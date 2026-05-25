'use client';

import type { Evaluation } from '@/lib/types/evaluation.types';

function clampScore(value: number) {
  if (Number.isNaN(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

export function EvaluationPanel({
  evaluation,
  totalMarks,
}: {
  evaluation: Evaluation;
  totalMarks: number;
}) {
  const scores = [
    { label: 'Content Relevance', value: clampScore(Number(evaluation.contentRelevanceScore)), color: 'bg-sky-600' },
    { label: 'Factual Accuracy', value: clampScore(Number(evaluation.factualAccuracyScore)), color: 'bg-emerald-600' },
    { label: 'Visual Relevance', value: clampScore(Number(evaluation.visualRelevanceScore)), color: 'bg-amber-500' },
  ];

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900">AI Evaluation</h3>
        <span className="text-xs text-slate-500">{evaluation.modelUsed ?? 'AI model'}</span>
      </div>

      <div className="mt-4 space-y-3">
        {scores.map((score) => (
          <div key={score.label}>
            <div className="mb-1 flex justify-between text-xs text-slate-600">
              <span>{score.label}</span>
              <span className="font-medium">{score.value.toFixed(1)} / 100</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${score.color}`} style={{ width: `${score.value}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-slate-200 pt-4">
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">Composite</span>
          <span className="font-semibold text-slate-900">{clampScore(Number(evaluation.compositeScore)).toFixed(1)} / 100</span>
        </div>
        <div className="mt-1 flex justify-between text-sm">
          <span className="text-slate-600">AI Marks</span>
          <span className="font-semibold text-brand-700">
            {Math.min(Number(evaluation.finalMarks), totalMarks).toFixed(1)} / {totalMarks}
          </span>
        </div>
      </div>

      {evaluation.aiFeedback ? (
        <div className="mt-4 rounded-md bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-500">AI Feedback</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{evaluation.aiFeedback}</p>
        </div>
      ) : null}
    </div>
  );
}
