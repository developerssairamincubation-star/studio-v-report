'use client';

import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

type WeightKey = 'weightContentRelevance' | 'weightFactualAccuracy' | 'weightVisualRelevance';

const labels: Record<WeightKey, string> = {
  weightContentRelevance: 'Content Relevance',
  weightFactualAccuracy: 'Factual Accuracy',
  weightVisualRelevance: 'Visual Relevance',
};

const descriptions: Record<WeightKey, string> = {
  weightContentRelevance: 'How relevant and on-topic is the video?',
  weightFactualAccuracy: 'Are the claims and facts in the video correct?',
  weightVisualRelevance: 'How relevant are the on-screen visuals?',
};

export function WeightSliders({
  value,
  onChange,
  disabled,
}: {
  value: Record<WeightKey, number>;
  onChange: (value: Record<WeightKey, number>) => void;
  disabled?: boolean;
}) {
  const total = Object.values(value).reduce((sum, v) => sum + v, 0);

  function normalizedPct(v: number) {
    if (total === 0) return 0;
    return Math.round((v / total) * 100);
  }

  return (
    <div className="space-y-5 rounded-[1.5rem] border border-white/70 bg-white/80 p-5">
      <div>
        <h4 className="text-sm font-semibold text-surface-ink">AI Scoring Weights</h4>
        <p className="mt-0.5 text-xs text-surface-subtle">
          Set the relative importance of each dimension independently. The system normalises them proportionally when computing the final score.
        </p>
      </div>

      {(Object.keys(value) as WeightKey[]).map((key) => (
        <div key={key} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <div>
              <Label>{labels[key]}</Label>
              <p className="text-xs text-surface-subtle">{descriptions[key]}</p>
            </div>
            <div className="flex items-center gap-2 text-right">
              <span className="text-xs text-surface-subtle">{normalizedPct(value[key])}% of total</span>
              <span className="min-w-[2.5rem] text-sm font-semibold text-brand-700">{value[key]}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              value={value[key]}
              disabled={disabled}
              className="h-2 w-full accent-brand-600"
              onChange={(event) =>
                onChange({ ...value, [key]: Math.max(0, Math.min(100, Number(event.target.value))) })
              }
            />
            <Input
              type="number"
              min={0}
              max={100}
              className="w-20"
              value={value[key]}
              disabled={disabled}
              onChange={(event) =>
                onChange({ ...value, [key]: Math.max(0, Math.min(100, Number(event.target.value))) })
              }
            />
          </div>
        </div>
      ))}

      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(value) as WeightKey[]).map((key) => (
          <div key={key} className="rounded-xl bg-brand-50 p-2 text-center">
            <p className="text-xs text-surface-subtle">{labels[key].split(' ')[0]}</p>
            <p className="text-sm font-bold text-brand-700">{normalizedPct(value[key])}%</p>
          </div>
        ))}
      </div>
    </div>
  );
}
