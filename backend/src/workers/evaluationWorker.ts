import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { Worker, type Job } from 'bullmq';

import { config } from '../config/app.config';
import { logger } from '../config/logger';
import { bullMqConnection } from '../config/redis.config';
import { buildScreenshotStorageKey, downloadFromS3, uploadFileToS3 } from '../config/s3.config';
import { findAssignmentById } from '../modules/assignments/assignments.repository';
import { listRubricCriteria } from '../modules/assignments/rubric.repository';
import { insertEvaluationResult } from '../modules/evaluations/evaluations.repository';
import {
  findSubmissionById,
  updateSubmissionRetryCount,
  updateSubmissionStatus,
} from '../modules/submissions/submissions.repository';
import { insertScreenshots } from '../modules/submissions/screenshots.repository';
import { notificationQueue } from '../queues/notification.queue';
import { getAIProvider } from '../services/ai/providerFactory';
import type { EvaluationJobData } from '../queues/evaluation.queue';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

const SCREENSHOT_COUNT = 5;

async function captureScreenshots(
  videoPath: string,
  submissionId: string,
): Promise<Array<{ frameNumber: number; filePath: string; capturedAtSeconds: number }>> {
  const screenshotDir = path.join(os.tmpdir(), `screenshots_${submissionId}_${Date.now()}`);
  fs.mkdirSync(screenshotDir, { recursive: true });

  // Get video duration first so we can space frames evenly
  const durationSeconds = await new Promise<number>((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(metadata.format.duration ?? 30);
    });
  });

  const interval = durationSeconds / (SCREENSHOT_COUNT + 1);
  const timestamps = Array.from({ length: SCREENSHOT_COUNT }, (_, i) =>
    Math.round(interval * (i + 1)),
  );

  const results: Array<{ frameNumber: number; filePath: string; capturedAtSeconds: number }> = [];

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const filePath = path.join(screenshotDir, `frame_${String(i + 1).padStart(2, '0')}.jpg`);

    await new Promise<void>((resolve, reject) => {
      ffmpeg(videoPath)
        .seekInput(ts)
        .outputOptions(['-vframes 1', '-q:v 3', '-hide_banner', '-loglevel error'])
        .output(filePath)
        .on('end', () => resolve())
        .on('error', reject)
        .run();
    });

    if (fs.existsSync(filePath)) {
      results.push({ frameNumber: i + 1, filePath, capturedAtSeconds: ts });
    }
  }

  return results;
}

const worker = new Worker<EvaluationJobData>(
  'video-evaluation',
  async (job: Job<EvaluationJobData>) => {
    const { submissionId } = job.data;
    const ai = getAIProvider();
    let videoPath: string | null = null;

    try {
      const submission = await findSubmissionById(submissionId);
      if (!submission) {
        throw new Error(`Submission ${submissionId} not found`);
      }

      const assignment = await findAssignmentById(submission.assignmentId);
      if (!assignment) {
        throw new Error(`Assignment ${submission.assignmentId} not found`);
      }

      const rawCriteria = await listRubricCriteria(submission.assignmentId);

      // Normalise rubric criteria weights proportionally so they sum to 100,
      // regardless of what raw values the teacher entered.
      const totalCriteriaWeight = rawCriteria.reduce(
        (sum, c) => sum + Number(c.weightPercentage),
        0,
      );
      const criteria = rawCriteria.map((c) => ({
        ...c,
        weightPercentage:
          totalCriteriaWeight > 0
            ? String((Number(c.weightPercentage) / totalCriteriaWeight) * 100)
            : String(100 / Math.max(rawCriteria.length, 1)),
      }));
      videoPath = path.join('/tmp', `videoeval_submission_${submissionId}_${Date.now()}.mp4`);

      await updateSubmissionStatus(submissionId, 'transcribing');
      await downloadFromS3({
        bucket: config.AWS_S3_BUCKET,
        key: submission.s3Key,
        destPath: videoPath,
      });

      logger.info({ submissionId }, 'Starting transcription');
      const { text: transcript } = await ai.transcribe(videoPath);

      await updateSubmissionStatus(submissionId, 'analyzing');
      logger.info({ submissionId }, 'Starting visual analysis');
      const visualResult = await ai.analyzeFrames(videoPath, assignment.description);

      await updateSubmissionStatus(submissionId, 'scoring');
      logger.info({ submissionId }, 'Starting rubric evaluation');
      const rubricResult = await ai.evaluateRubric(transcript, assignment, criteria);

      const factResult = await ai.factCheck(transcript, assignment.description);

      const clampScore = (val: number) => Math.max(0, Math.min(100, val));

      // Derive the content-relevance score directly from the per-criterion AI
      // scores, weighted by the teacher's (already normalised) rubric weights.
      // Criterion scores are clamped to 0–100 first so AI over-range values
      // can never inflate the composite.
      const rubricContentScore =
        rubricResult.criteriaScores.length > 0
          ? rubricResult.criteriaScores.reduce((sum, score) => {
              const criterion = criteria.find((c) => c.id === score.criterionId);
              const weight = criterion ? Number(criterion.weightPercentage) : 0;
              // criteria weights were already normalised to sum to 100 above
              return sum + (clampScore(score.score) * weight) / 100;
            }, 0)
          : clampScore(rubricResult.overallContentScore);

      const clampedContentScore = clampScore(rubricContentScore);
      const clampedAccuracyScore = clampScore(factResult.accuracyScore);
      const clampedVisualScore = clampScore(visualResult.relevanceScore);

      // Normalise AI dimension weights proportionally (teacher can set them to
      // any value; the system computes each dimension's share of the total).
      const rawContent = Number(assignment.weightContentRelevance);
      const rawAccuracy = Number(assignment.weightFactualAccuracy);
      const rawVisual = Number(assignment.weightVisualRelevance);
      const totalAiWeight = rawContent + rawAccuracy + rawVisual;
      const contentWeight = totalAiWeight > 0 ? rawContent / totalAiWeight : 1 / 3;
      const accuracyWeight = totalAiWeight > 0 ? rawAccuracy / totalAiWeight : 1 / 3;
      const visualWeight = totalAiWeight > 0 ? rawVisual / totalAiWeight : 1 / 3;

      // Weights sum to 1 and each input is 0–100, so composite is always 0–100.
      // The explicit clamp is a safeguard against floating-point edge cases.
      const compositeScore = clampScore(
        clampedContentScore * contentWeight +
          clampedAccuracyScore * accuracyWeight +
          clampedVisualScore * visualWeight,
      );
      const finalMarks = (compositeScore / 100) * Number(assignment.totalMarks);

      await insertEvaluationResult({
        submissionId,
        transcript,
        contentRelevanceScore: clampedContentScore,
        factualAccuracyScore: clampedAccuracyScore,
        visualRelevanceScore: clampedVisualScore,
        compositeScore,
        finalMarks,
        rubricBreakdown: rubricResult.criteriaScores.map((score) => {
          const criterion = criteria.find((item) => item.id === score.criterionId);
          return {
            criterionId: score.criterionId,
            name: criterion?.name ?? 'Unknown',
            weight: Number(criterion?.weightPercentage ?? 0),
            score: clampScore(score.score),
            feedback: score.feedback,
          };
        }),
        aiFeedback: rubricResult.overallFeedback,
        modelUsed: ai.providerName,
      });

      await updateSubmissionStatus(submissionId, 'evaluated', { evaluatedAt: new Date() });

      // Capture screenshots in the background — non-fatal if it fails
      try {
        const frames = await captureScreenshots(videoPath, submissionId);
        const screenshotRecords: Array<{
          submissionId: string;
          storageKey: string;
          frameNumber: number;
          capturedAtSeconds: number;
        }> = [];

        for (const frame of frames) {
          const storageKey = buildScreenshotStorageKey({
            submissionId,
            frameNumber: frame.frameNumber,
          });
          await uploadFileToS3({
            bucket: config.AWS_S3_BUCKET,
            key: storageKey,
            filePath: frame.filePath,
            contentType: 'image/jpeg',
          });
          screenshotRecords.push({
            submissionId,
            storageKey,
            frameNumber: frame.frameNumber,
            capturedAtSeconds: frame.capturedAtSeconds,
          });
        }

        if (screenshotRecords.length > 0) {
          await insertScreenshots(screenshotRecords);
          logger.info({ submissionId, count: screenshotRecords.length }, 'Screenshots stored');
        }

        // Clean up temp screenshot files
        for (const frame of frames) {
          if (fs.existsSync(frame.filePath)) {
            fs.unlinkSync(frame.filePath);
          }
        }
        if (frames.length > 0) {
          const screenshotDir = path.dirname(frames[0].filePath);
          if (fs.existsSync(screenshotDir)) {
            fs.rmdirSync(screenshotDir);
          }
        }
      } catch (screenshotErr) {
        logger.warn({ submissionId, screenshotErr }, 'Screenshot capture failed (non-fatal)');
      }

      await notificationQueue.add('evaluation_complete', {
        type: 'evaluation_complete',
        submissionId,
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
      });

      logger.info({ submissionId, compositeScore }, 'Evaluation complete');
    } catch (err) {
      logger.error({ submissionId, err }, 'Evaluation worker error');
      await updateSubmissionRetryCount(submissionId);

      if (job.attemptsMade >= (job.opts.attempts ?? 3) - 1) {
        await updateSubmissionStatus(submissionId, 'failed', {
          errorMessage: err instanceof Error ? err.message : String(err),
        });
      }

      throw err;
    } finally {
      if (videoPath && fs.existsSync(videoPath)) {
        fs.unlinkSync(videoPath);
      }
    }
  },
  {
    connection: bullMqConnection,
    concurrency: config.EVAL_QUEUE_CONCURRENCY,
    limiter: {
      max: config.EVAL_RATE_MAX,
      duration: config.EVAL_RATE_WINDOW_MS,
    },
  },
);

worker.on('completed', (job) => logger.info({ jobId: job.id }, 'Evaluation job completed'));
worker.on('failed', (job, err) => {
  logger.error({ jobId: job?.id, err }, 'Evaluation job failed');
});

export { worker as evaluationWorker };
