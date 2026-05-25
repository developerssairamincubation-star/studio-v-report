import * as fs from 'fs';
import * as path from 'path';

import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { FileState, GoogleAIFileManager } from '@google/generative-ai/server';

import { config } from '../../../config/app.config';
import { logger } from '../../../config/logger';
import type { AssignmentRecord } from '../../../modules/assignments/assignments.repository';
import type {
  AIEvaluationProvider,
  FactCheckResult,
  RubricCriterionInput,
  RubricEvaluationResult,
  TranscriptionResult,
  VisualAnalysisResult,
} from '../types';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

function extractJson<T>(raw: string): T {
  const cleaned = raw.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned) as T;
}

async function extractFrames(videoPath: string, framesDir: string) {
  await new Promise<void>((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions(['-vf fps=0.1', '-frames:v 20', '-hide_banner', '-loglevel error'])
      .output(path.join(framesDir, 'frame_%04d.jpg'))
      .on('end', () => resolve())
      .on('error', reject)
      .run();
  });
}

export class GeminiProvider implements AIEvaluationProvider {
  readonly providerName = config.GEMINI_MODEL;

  private readonly genAI: GoogleGenerativeAI;

  private readonly fileManager: GoogleAIFileManager;

  constructor() {
    if (!config.GEMINI_API_KEY.trim()) {
      throw new Error('GEMINI_API_KEY is required when AI_PROVIDER=gemini');
    }

    this.genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);
    this.fileManager = new GoogleAIFileManager(config.GEMINI_API_KEY);
  }

  async transcribe(videoPath: string): Promise<TranscriptionResult> {
    const model = this.genAI.getGenerativeModel({ model: this.providerName });
    const uploadResult = await this.fileManager.uploadFile(videoPath, {
      mimeType: 'video/mp4',
      displayName: path.basename(videoPath),
    });

    logger.info({ uri: uploadResult.file.uri }, 'Gemini file upload complete');

    // Wait for Gemini to finish processing the file.
    // After upload the file starts in PROCESSING state and must reach ACTIVE
    // before it can be referenced in generateContent. Poll until it is ready.
    let geminiFile = uploadResult.file;
    const POLL_INTERVAL_MS = 3_000;
    const MAX_WAIT_MS = 120_000; // 2 minutes max
    const deadline = Date.now() + MAX_WAIT_MS;

    // Poll while NOT active (covers PROCESSING, STATE_UNSPECIFIED, and any unknown states)
    while (geminiFile.state !== FileState.ACTIVE) {
      if (geminiFile.state === FileState.FAILED) {
        throw new Error(`Gemini file processing failed: ${geminiFile.name}`);
      }
      if (Date.now() > deadline) {
        throw new Error(`Gemini file ${geminiFile.name} did not become ACTIVE within 2 minutes (last state: ${geminiFile.state})`);
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      geminiFile = await this.fileManager.getFile(geminiFile.name);
      logger.info({ state: geminiFile.state, name: geminiFile.name }, 'Waiting for Gemini file to become ACTIVE');
    }

    logger.info({ uri: geminiFile.uri }, 'Gemini file is ACTIVE, starting transcription');

    const result = await model.generateContent([
      {
        fileData: {
          fileUri: geminiFile.uri,
          mimeType: geminiFile.mimeType ?? 'video/mp4',
        },
      },
      {
        text: 'Transcribe all spoken words in this video. Return only the transcript text. No timestamps, no speaker labels, no formatting.',
      },
    ]);

    // Clean up the uploaded file from Gemini's storage to avoid accumulation
    await this.fileManager.deleteFile(geminiFile.name).catch(() => {
      // Non-fatal — files are auto-deleted by Gemini after 48 hours
    });

    return { text: result.response.text() };
  }

  async analyzeFrames(
    videoPath: string,
    assignmentDescription: string,
  ): Promise<VisualAnalysisResult> {
    const framesDir = path.join('/tmp', `videoeval_frames_${Date.now()}`);
    fs.mkdirSync(framesDir, { recursive: true });

    try {
      await extractFrames(videoPath, framesDir);
      const frameFiles = fs
        .readdirSync(framesDir)
        .filter((fileName) => fileName.endsWith('.jpg'))
        .sort()
        .slice(0, 20);

      if (!frameFiles.length) {
        return { relevanceScore: 50, description: 'No frames could be extracted.' };
      }

      const frameParts = frameFiles.map((fileName) => ({
        inlineData: {
          data: fs.readFileSync(path.join(framesDir, fileName)).toString('base64'),
          mimeType: 'image/jpeg',
        },
      }));

      const model = this.genAI.getGenerativeModel({ model: this.providerName });
      const result = await model.generateContent([
        ...frameParts,
        {
          text: `Assignment topic: "${assignmentDescription}". Analyze these video frames. Return ONLY a JSON object: { "relevanceScore": <0-100>, "description": "<one sentence>" }`,
        },
      ]);

      return extractJson<VisualAnalysisResult>(result.response.text());
    } finally {
      fs.rmSync(framesDir, { recursive: true, force: true });
    }
  }

  async evaluateRubric(
    transcript: string,
    assignment: AssignmentRecord,
    criteria: RubricCriterionInput[],
  ): Promise<RubricEvaluationResult> {
    const rubricJson = JSON.stringify(
      criteria
        .slice()
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((criterion) => ({
          criterion_id: criterion.id,
          name: criterion.name,
          weight: Number(criterion.weightPercentage),
          instructions:
            criterion.description ?? `Evaluate the student's coverage of: ${criterion.name}`,
        })),
    );

    const prompt = `You are an expert educational evaluator. Evaluate the student transcript against the rubric. Return ONLY valid JSON - no markdown, no explanation.

ASSIGNMENT DESCRIPTION:
${assignment.description}

RUBRIC CRITERIA:
${rubricJson}

STUDENT TRANSCRIPT:
${transcript}

Return this exact structure:
{
  "criteriaScores": [
    { "criterionId": "<uuid>", "score": <0-100>, "feedback": "<one sentence>" }
  ],
  "overallContentScore": <0-100>,
  "overallFeedback": "<2-3 sentences>"
}`;

    const model = this.genAI.getGenerativeModel({ model: this.providerName });
    const result = await model.generateContent(prompt);
    return extractJson<RubricEvaluationResult>(result.response.text());
  }

  async factCheck(
    transcript: string,
    assignmentDescription: string,
  ): Promise<FactCheckResult> {
    const prompt = `You are a fact-checker. Review this student transcript for factual accuracy related to the topic.

TOPIC: ${assignmentDescription}

TRANSCRIPT:
${transcript}

Return ONLY valid JSON:
{
  "accuracyScore": <0-100>,
  "flaggedClaims": [
    { "claim": "<exact quote>", "verdict": "<brief correction or accurate>" }
  ]
}`;

    const model = this.genAI.getGenerativeModel({ model: this.providerName });
    const result = await model.generateContent(prompt);
    return extractJson<FactCheckResult>(result.response.text());
  }
}
