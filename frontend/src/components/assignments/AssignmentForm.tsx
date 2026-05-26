'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { assignmentSchema } from '@/lib/schemas/assignment.schema';
import type { AssignmentDetail, CreateAssignmentPayload } from '@/lib/types/assignment.types';
import { toDateTimeLocal } from '@/lib/utils/formatDate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RubricBuilder } from './RubricBuilder';
import type { RubricCriterionDraft } from './RubricCriterionRow';
import { DateTimePicker } from '@/components/shared/DateTimePicker';
import { WeightSliders } from './WeightSliders';

type AssignmentValues = Record<string, any>;

function normaliseCriteria(criteria: RubricCriterionDraft[]) {
  return criteria.map((criterion, index) => ({
    ...criterion,
    sortOrder: index,
    description: criterion.description || null,
  }));
}

export function AssignmentForm({
  initialValues,
  onSubmit,
  loading,
  readOnly,
}: {
  initialValues?: Partial<AssignmentDetail>;
  onSubmit: (payload: CreateAssignmentPayload) => void;
  loading?: boolean;
  readOnly?: boolean;
}) {
  const initialWeights = useMemo(
    () => ({
      weightContentRelevance: Number(initialValues?.weights?.contentRelevance ?? initialValues?.weightContentRelevance ?? 50),
      weightFactualAccuracy: Number(initialValues?.weights?.factualAccuracy ?? initialValues?.weightFactualAccuracy ?? 30),
      weightVisualRelevance: Number(initialValues?.weights?.visualRelevance ?? initialValues?.weightVisualRelevance ?? 20),
    }),
    [initialValues],
  );

  const [weights, setWeights] = useState(initialWeights);
  const [criteria, setCriteria] = useState<RubricCriterionDraft[]>(
    initialValues?.rubricCriteria?.length
      ? initialValues.rubricCriteria.map((criterion) => ({
          id: criterion.id,
          name: criterion.name,
          description: criterion.description,
          weightPercentage: Number(criterion.weightPercentage),
          sortOrder: criterion.sortOrder,
        }))
      : [
          {
            name: 'Content Coverage',
            description: '',
            weightPercentage: 100,
            sortOrder: 0,
          },
        ],
  );

  const form = useForm<AssignmentValues>({
    resolver: zodResolver(assignmentSchema as any),
    defaultValues: {
      title: initialValues?.title ?? '',
      description: initialValues?.description ?? '',
      totalMarks: initialValues?.totalMarks ?? 100,
      deadline: toDateTimeLocal(initialValues?.deadline ?? ''),
      allowResubmission: initialValues?.allowResubmission ?? true,
      weightContentRelevance: initialWeights.weightContentRelevance,
      weightFactualAccuracy: initialWeights.weightFactualAccuracy,
      weightVisualRelevance: initialWeights.weightVisualRelevance,
      rubricCriteria: normaliseCriteria(criteria),
    },
  });

  useEffect(() => {
    form.setValue('weightContentRelevance', weights.weightContentRelevance);
    form.setValue('weightFactualAccuracy', weights.weightFactualAccuracy);
    form.setValue('weightVisualRelevance', weights.weightVisualRelevance);
  }, [form, weights]);

  useEffect(() => {
    form.setValue('rubricCriteria', normaliseCriteria(criteria));
  }, [criteria, form]);

  return (
    <form
      className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]"
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          title: values.title,
          description: values.description,
          totalMarks: 100,
          deadline: new Date(values.deadline).toISOString(),
          allowResubmission: values.allowResubmission,
          weightContentRelevance: values.weightContentRelevance,
          weightFactualAccuracy: values.weightFactualAccuracy,
          weightVisualRelevance: values.weightVisualRelevance,
          rubricCriteria: normaliseCriteria(criteria),
        }),
      )}
    >
      <div className="space-y-6">
        <div className="space-y-5 rounded-[1.75rem] border border-white/70 bg-white/90 p-6 shadow-card">
          <div>
            <h3 className="text-lg font-semibold text-surface-ink">Assignment Details</h3>
            <p className="text-sm text-surface-subtle">The description is sent verbatim to the evaluation pipeline, so keep it specific.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" placeholder="Unit 3: Climate Change Presentation" disabled={readOnly} {...form.register('title')} />
            {form.formState.errors.title ? <p className="text-sm text-red-600">{String(form.formState.errors.title.message)}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" placeholder="Describe the assignment brief in detail." disabled={readOnly} {...form.register('description')} />
            {form.formState.errors.description ? <p className="text-sm text-red-600">{String(form.formState.errors.description.message)}</p> : null}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="totalMarks">Total Marks</Label>
              <Input
                id="totalMarks"
                type="number"
                value={100}
                disabled
                readOnly
                className="cursor-not-allowed"
                title="Total marks are fixed at 100"
              />
              <p className="text-xs text-surface-subtle">Fixed at 100 — scoring weights determine the distribution.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadline">Deadline</Label>
              <DateTimePicker
                id="deadline"
                disabled={readOnly}
                value={form.watch('deadline') ?? ''}
                onChange={(next) => form.setValue('deadline', next, { shouldValidate: true })}
              />
              {form.formState.errors.deadline ? (
                <p className="text-sm text-red-600">{String(form.formState.errors.deadline.message)}</p>
              ) : null}
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-surface-subtle">
            <input type="checkbox" disabled={readOnly} {...form.register('allowResubmission')} />
            Allow resubmission
          </label>
        </div>

        <WeightSliders value={weights} onChange={setWeights} disabled={readOnly} />

        <Button type="submit" loading={loading} disabled={readOnly}>
          {initialValues ? 'Save Assignment' : 'Save as Draft'}
        </Button>
      </div>

      <RubricBuilder criteria={criteria} onChange={setCriteria} disabled={readOnly} />
    </form>
  );
}
