'use client';

import { useMemo } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

function parseEmails(rawValue: string) {
  return rawValue
    .split(/[\n,]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function InviteStudentsDialog({
  onSubmit,
  loading,
}: {
  onSubmit: (emails: string[]) => Promise<unknown> | unknown;
  loading?: boolean;
}) {
  const form = useForm<{ emails: string }>({
    defaultValues: {
      emails: '',
    },
  });

  const emails = parseEmails(form.watch('emails'));
  const countLabel = useMemo(() => (emails.length ? `${emails.length} email${emails.length > 1 ? 's' : ''}` : 'No emails'), [emails]);

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit(async ({ emails: rawEmails }) => {
        const parsedEmails = parseEmails(rawEmails);
        if (!parsedEmails.length) {
          form.setError('emails', { message: 'Add at least one email address.' });
          return;
        }

        await onSubmit(parsedEmails);
        form.reset();
      })}
    >
      <div className="space-y-2">
        <Label htmlFor="invite-emails">Student Emails</Label>
        <Textarea
          id="invite-emails"
          placeholder="student1@school.edu&#10;student2@school.edu"
          {...form.register('emails')}
        />
        <div className="flex items-center justify-between text-xs text-surface-subtle">
          <span>Enter one per line or comma-separated.</span>
          <span>{countLabel}</span>
        </div>
        {form.formState.errors.emails ? <p className="text-sm text-red-600">{form.formState.errors.emails.message}</p> : null}
      </div>

      <Button type="submit" loading={loading}>
        Send Invitations
      </Button>
    </form>
  );
}
