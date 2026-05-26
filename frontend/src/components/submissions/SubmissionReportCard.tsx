'use client';

import { Download, Award, BookOpen, Brain, Eye, CheckCircle2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SubmissionReport, SubmissionReportCriterionScore } from '@/lib/types/submission.types';
import { formatDateTime } from '@/lib/utils/formatDate';

function ScoreBar({ value, max = 100, color = 'brand' }: { value: number; max?: number; color?: 'brand' | 'emerald' | 'amber' }) {
  const pct = Math.round((value / max) * 100);
  const colorClass =
    color === 'emerald' ? 'bg-emerald-500' : color === 'amber' ? 'bg-amber-500' : 'bg-brand-600';
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right text-xs font-semibold tabular-nums text-slate-700">
        {pct}%
      </span>
    </div>
  );
}

function CriterionRow({ criterion }: { criterion: SubmissionReportCriterionScore }) {
  const score = Math.round(criterion.score);
  const color = score >= 70 ? 'text-emerald-700' : score >= 40 ? 'text-amber-700' : 'text-red-700';
  const bg = score >= 70 ? 'bg-emerald-50 border-emerald-100' : score >= 40 ? 'bg-amber-50 border-amber-100' : 'bg-red-50 border-red-100';

  return (
    <div className={`rounded-2xl border p-4 ${bg}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{criterion.name}</p>
          <p className="text-xs text-slate-500">Weight: {Math.round(criterion.weight)}%</p>
        </div>
        <span className={`text-2xl font-bold tabular-nums ${color}`}>{score}<span className="text-sm font-normal text-slate-400">/100</span></span>
      </div>
      {criterion.feedback ? (
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{criterion.feedback}</p>
      ) : null}
    </div>
  );
}

export function SubmissionReportCard({ report }: { report: SubmissionReport }) {
  const handlePrint = () => {
    window.print();
  };

  const { submission, assignment, classroom, institution, evaluation, grade, screenshots, rubricCriteria } = report;
  const isGraded = grade !== null;
  const aiMarks = evaluation ? Math.round(evaluation.aiMarks * 10) / 10 : null;
  const finalMarks = grade ? Math.round(grade.finalMarks * 10) / 10 : aiMarks;
  const totalMarks = assignment.totalMarks;
  const percentage = finalMarks !== null ? Math.round((finalMarks / totalMarks) * 100) : null;

  return (
    <>
      {/* Print action — hidden in print */}
      <div className="no-print mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Evaluation Report</h2>
          <p className="text-sm text-slate-500">
            {isGraded ? 'Grade published · ' : 'Pending final approval · '}
            {assignment.title}
          </p>
        </div>
        <Button onClick={handlePrint} variant="outline" className="gap-2">
          <Download className="h-4 w-4" />
          Download PDF
        </Button>
      </div>

      {/* Printable report */}
      <div
        className="report-card space-y-6 rounded-[1.75rem] border border-slate-200 bg-white p-8 shadow-sm print:rounded-none print:border-0 print:shadow-none"
      >
        {/* Header */}
        <div className="border-b border-slate-100 pb-6 print:pb-4">
          <div className="flex flex-col gap-1">
            {institution ? (
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
                {institution.name}
              </p>
            ) : null}
            <h1 className="text-2xl font-bold text-slate-900 print:text-xl">{assignment.title}</h1>
            <p className="text-sm text-slate-500">
              {classroom ? `${classroom.name}${classroom.subjectCode ? ` · ${classroom.subjectCode}` : ''}${classroom.academicYear ? ` · AY ${classroom.academicYear}` : ''}` : ''}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-6 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-400">Student</p>
              <p className="font-semibold text-slate-800">{submission.studentName ?? '—'}</p>
              {submission.studentEmail ? <p className="text-xs text-slate-500">{submission.studentEmail}</p> : null}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Submitted</p>
              <p className="font-semibold text-slate-800">{formatDateTime(submission.submittedAt)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Deadline</p>
              <p className="font-semibold text-slate-800">{formatDateTime(assignment.deadline)}</p>
            </div>
            {grade ? (
              <div>
                <p className="text-xs font-medium text-slate-400">Reviewed by</p>
                <p className="font-semibold text-slate-800">{grade.teacherName ?? 'Teacher'}</p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Score summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-brand-50 p-5 text-center">
            <Award className="h-6 w-6 text-brand-600" />
            <p className="mt-2 text-4xl font-black tabular-nums text-brand-700">
              {finalMarks ?? '—'}
            </p>
            <p className="mt-0.5 text-sm font-medium text-brand-600">
              out of {totalMarks}
              {percentage !== null ? ` · ${percentage}%` : ''}
            </p>
            <p className="mt-1 text-xs text-brand-500">{isGraded ? 'Final Grade' : 'AI Score'}</p>
          </div>

          <div className="col-span-2 space-y-3 rounded-2xl bg-slate-50 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">AI Dimension Scores</p>
            {evaluation ? (
              <div className="space-y-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" />Content Relevance</span>
                    <span className="font-medium">{assignment.weights.contentRelevance}% weight</span>
                  </div>
                  <ScoreBar value={evaluation.contentRelevanceScore} color="brand" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1"><Brain className="h-3 w-3" />Factual Accuracy</span>
                    <span className="font-medium">{assignment.weights.factualAccuracy}% weight</span>
                  </div>
                  <ScoreBar value={evaluation.factualAccuracyScore} color="emerald" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1"><Eye className="h-3 w-3" />Visual Relevance</span>
                    <span className="font-medium">{assignment.weights.visualRelevance}% weight</span>
                  </div>
                  <ScoreBar value={evaluation.visualRelevanceScore} color="amber" />
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Evaluation data not available</p>
            )}
          </div>
        </div>

        {/* Grade decision */}
        {grade ? (
          <div className={`flex items-start gap-3 rounded-2xl border p-4 ${grade.isAiApproved ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
            {grade.isAiApproved ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            )}
            <div>
              <p className={`font-semibold ${grade.isAiApproved ? 'text-emerald-800' : 'text-amber-800'}`}>
                {grade.isAiApproved ? 'AI evaluation approved' : `Grade overridden → ${grade.finalMarks} / ${totalMarks}`}
              </p>
              {grade.overrideReason ? (
                <p className="mt-1 text-sm text-amber-700">{grade.overrideReason}</p>
              ) : null}
              {grade.teacherNotes ? (
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{grade.teacherNotes}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Screenshots */}
        {screenshots.length > 0 ? (
          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
              Video Frames
            </h3>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {screenshots.map((s) => (
                <div key={s.frameNumber} className="overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                  <img
                    src={s.url}
                    alt={`Frame ${s.frameNumber}`}
                    className="aspect-video w-full object-cover"
                    loading="lazy"
                  />
                  {s.capturedAtSeconds !== null ? (
                    <p className="p-1 text-center text-[10px] text-slate-400">
                      {Math.floor(s.capturedAtSeconds / 60)}:{String(Math.round(s.capturedAtSeconds % 60)).padStart(2, '0')}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Rubric breakdown */}
        {evaluation && evaluation.rubricBreakdown.length > 0 ? (
          <div className="print:break-inside-avoid">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
              Rubric Breakdown
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              {evaluation.rubricBreakdown.map((criterion) => (
                <CriterionRow key={criterion.criterionId} criterion={criterion} />
              ))}
            </div>
            {evaluation.aiFeedback ? (
              <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">AI Overall Feedback</p>
                <p className="text-sm leading-relaxed text-slate-700">{evaluation.aiFeedback}</p>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Transcript */}
        {evaluation?.transcript ? (
          <div className="print:break-inside-avoid">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
              Transcript
            </h3>
            <div className="max-h-72 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50 p-4 print:max-h-none print:overflow-visible">
              <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700">
                {evaluation.transcript}
              </p>
            </div>
          </div>
        ) : null}

        {/* Footer */}
        <div className="border-t border-slate-100 pt-4 text-xs text-slate-400 print:pt-2">
          <div className="flex flex-wrap justify-between gap-2">
            <span>Report generated for {submission.studentName ?? 'student'}</span>
            {evaluation?.modelUsed ? <span>Evaluated by {evaluation.modelUsed}</span> : null}
            {grade ? <span>Graded {formatDateTime(grade.gradedAt)}</span> : null}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          .report-card, .report-card * { visibility: visible; }
          .report-card { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>
    </>
  );
}
