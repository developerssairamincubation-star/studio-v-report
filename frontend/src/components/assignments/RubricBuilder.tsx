'use client';

import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { RubricCriterionRow, type RubricCriterionDraft } from './RubricCriterionRow';

function syncSortOrder(criteria: RubricCriterionDraft[]) {
  return criteria.map((criterion, index) => ({
    ...criterion,
    sortOrder: index,
  }));
}

export function RubricBuilder({
  criteria,
  onChange,
  disabled,
}: {
  criteria: RubricCriterionDraft[];
  onChange: (criteria: RubricCriterionDraft[]) => void;
  disabled?: boolean;
}) {
  const totalWeight = criteria.reduce((sum, criterion) => sum + Number(criterion.weightPercentage || 0), 0);

  return (
    <div className="space-y-4 rounded-[1.75rem] border border-white/70 bg-white/90 p-5 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-surface-ink">Rubric Builder</h3>
          <p className="text-sm text-surface-subtle">Set a relative weight for each criterion. Weights are normalised proportionally — no need to sum to 100.</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onChange(
              syncSortOrder([
                ...criteria,
                {
                  name: '',
                  description: '',
                  weightPercentage: Math.max(0, 100 - totalWeight),
                  sortOrder: criteria.length,
                },
              ]),
            )
          }
          disabled={disabled || criteria.length >= 10}
        >
          <Plus className="h-4 w-4" />
          Add Criterion
        </Button>
      </div>

      <div className="space-y-3">
        {criteria.map((criterion, index) => (
          <RubricCriterionRow
            key={criterion.id ?? `new-${index}`}
            criterion={criterion}
            disabled={disabled}
            onChange={(nextValue) => {
              const nextCriteria = [...criteria];
              nextCriteria[index] = nextValue;
              onChange(syncSortOrder(nextCriteria));
            }}
            onMoveUp={() => {
              if (index === 0) {
                return;
              }
              const nextCriteria = [...criteria];
              [nextCriteria[index - 1], nextCriteria[index]] = [nextCriteria[index], nextCriteria[index - 1]];
              onChange(syncSortOrder(nextCriteria));
            }}
            onMoveDown={() => {
              if (index === criteria.length - 1) {
                return;
              }
              const nextCriteria = [...criteria];
              [nextCriteria[index + 1], nextCriteria[index]] = [nextCriteria[index], nextCriteria[index + 1]];
              onChange(syncSortOrder(nextCriteria));
            }}
            onRemove={() => onChange(syncSortOrder(criteria.filter((_, criterionIndex) => criterionIndex !== index)))}
          />
        ))}
      </div>

      <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-surface-subtle">
        <span className="font-semibold text-surface-ink">Total weight: {totalWeight}</span>
        {' · '}
        each criterion contributes proportionally (e.g. a weight-4 in a total of 10 = 40% of the content score).
      </div>
    </div>
  );
}
