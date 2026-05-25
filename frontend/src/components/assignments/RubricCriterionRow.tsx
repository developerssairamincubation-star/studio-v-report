'use client';

import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export interface RubricCriterionDraft {
  id?: string;
  name: string;
  description?: string | null;
  weightPercentage: number;
  sortOrder: number;
}

export function RubricCriterionRow({
  criterion,
  disabled,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
}: {
  criterion: RubricCriterionDraft;
  disabled?: boolean;
  onChange: (nextValue: RubricCriterionDraft) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  return (
    <div className="rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-surface-subtle">
          <GripVertical className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-[0.16em]">Criterion</span>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onMoveUp} disabled={disabled}>
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onMoveDown} disabled={disabled}>
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onRemove} disabled={disabled}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr_120px]">
        <Input
          value={criterion.name}
          placeholder="Criterion name"
          disabled={disabled}
          onChange={(event) => onChange({ ...criterion, name: event.target.value })}
        />
        <Textarea
          value={criterion.description ?? ''}
          placeholder="Criterion description"
          disabled={disabled}
          className="min-h-[76px]"
          onChange={(event) => onChange({ ...criterion, description: event.target.value })}
        />
        <Input
          type="number"
          min={0}
          max={100}
          value={criterion.weightPercentage}
          placeholder="Weight %"
          disabled={disabled}
          onChange={(event) =>
            onChange({
              ...criterion,
              weightPercentage: Number(event.target.value),
            })
          }
        />
      </div>
    </div>
  );
}
