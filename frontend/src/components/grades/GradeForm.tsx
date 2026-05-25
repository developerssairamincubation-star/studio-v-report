'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateGrade } from '@/lib/hooks/useGrades';
import { gradeSchema, type GradeFormValues } from '@/lib/schemas/grade.schema';
import type { Evaluation } from '@/lib/types/evaluation.types';

export function GradeForm({
  submissionId,
  evaluation,
  totalMarks,
}: {
  submissionId: string;
  evaluation: Evaluation;
  totalMarks: number;
}) {
  const [overrideMode, setOverrideMode] = useState(false);
  const form = useForm<GradeFormValues>({
    resolver: zodResolver(gradeSchema),
    defaultValues: {
      finalMarks: Math.min(Number(evaluation.finalMarks), totalMarks),
      teacherNotes: '',
      overrideReason: '',
    },
  });
  const createGradeMutation = useCreateGrade<GradeFormValues>(submissionId, form.setError);

  const aiMarks = Math.min(Number(evaluation.finalMarks), totalMarks);
  const currentMarks = Number(form.watch('finalMarks') ?? aiMarks);
  const deviation = totalMarks > 0 ? Math.abs(currentMarks - aiMarks) / totalMarks : 0;
  const requiresReason = overrideMode && deviation > 0.2;

  const submitOverride = (values: GradeFormValues) => {
    if (requiresReason && !values.overrideReason?.trim()) {
      form.setError('overrideReason', {
        message: 'Override reason is required when deviation is greater than 20%.',
      });
      return;
    }

    createGradeMutation.mutate({
      isAiApproved: false,
      finalMarks: values.finalMarks,
      teacherNotes: values.teacherNotes || undefined,
      overrideReason: values.overrideReason || undefined,
    });
  };

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">Grade Submission</h3>

      {!overrideMode ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-slate-600">
            AI recommended mark:{' '}
            <span className="font-semibold text-brand-700">
              {aiMarks.toFixed(1)} / {totalMarks}
            </span>
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ConfirmDialog
              trigger={
                <Button type="button" loading={createGradeMutation.isPending} className="w-full sm:w-auto">
                  Approve AI Score
                </Button>
              }
              title="Approve AI score?"
              description={`This publishes ${aiMarks.toFixed(1)} / ${totalMarks} as the final mark.`}
              confirmLabel="Approve and Publish"
              variant="default"
              onConfirm={() =>
                createGradeMutation.mutateAsync({
                  isAiApproved: true,
                  finalMarks: aiMarks,
                })
              }
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setOverrideMode(true)}
              disabled={createGradeMutation.isPending}
            >
              Override
            </Button>
          </div>
        </div>
      ) : (
        <form className="mt-4 space-y-4" onSubmit={form.handleSubmit(submitOverride)}>
          <div className="space-y-2">
            <Label htmlFor="finalMarks">Final Marks out of {totalMarks}</Label>
            <Input id="finalMarks" type="number" step="0.5" {...form.register('finalMarks')} />
            {requiresReason ? (
              <p className="text-xs text-amber-700">Deviation is greater than 20%; add an override reason.</p>
            ) : null}
            {form.formState.errors.finalMarks ? (
              <p className="text-sm text-red-600">{form.formState.errors.finalMarks.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="overrideReason">Override Reason</Label>
            <Textarea
              id="overrideReason"
              rows={3}
              placeholder="Explain why the AI score is being adjusted."
              {...form.register('overrideReason')}
            />
            {form.formState.errors.overrideReason ? (
              <p className="text-sm text-red-600">{form.formState.errors.overrideReason.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="teacherNotes">Teacher Notes</Label>
            <Textarea
              id="teacherNotes"
              rows={3}
              placeholder="Feedback visible to the student."
              {...form.register('teacherNotes')}
            />
            {form.formState.errors.teacherNotes ? (
              <p className="text-sm text-red-600">{form.formState.errors.teacherNotes.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" loading={createGradeMutation.isPending}>
              Publish Grade
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOverrideMode(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
