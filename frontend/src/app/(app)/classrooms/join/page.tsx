'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { joinClassroomSchema } from '@/lib/schemas/classroom.schema';
import { classroomsApi } from '@/lib/api/classrooms.api';
import { toast } from '@/lib/stores/toast.store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type JoinValues = z.infer<typeof joinClassroomSchema>;

export default function JoinClassroomPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<JoinValues>({
    resolver: zodResolver(joinClassroomSchema),
    defaultValues: {
      joinCode: '',
    },
  });

  const onSubmit = async (values: JoinValues) => {
    setError(null);
    try {
      const result = await classroomsApi.join(values.joinCode);
      toast.success('Joined classroom successfully.');
      router.push(`/classrooms/${result.classroom.id}`);
    } catch (requestError) {
      if (axios.isAxiosError(requestError)) {
        const message = requestError.response?.data?.error?.message ?? '';
        if (message.toLowerCase().includes('already')) {
          setError("You're already a member of this classroom.");
          return;
        }
      }
      setError('No active classroom found with that code.');
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle>Join Classroom</CardTitle>
          <CardDescription>Enter the classroom join code exactly as provided by your teacher or coordinator.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={form.handleSubmit((values) => void onSubmit(values))}>
            <div className="space-y-2">
              <Label htmlFor="joinCode">Join Code</Label>
              <Input
                id="joinCode"
                className="text-center font-mono text-lg tracking-[0.35em] uppercase"
                maxLength={12}
                {...form.register('joinCode')}
                onChange={(event) => form.setValue('joinCode', event.target.value.toUpperCase())}
              />
              {form.formState.errors.joinCode ? <p className="text-sm text-red-600">{form.formState.errors.joinCode.message}</p> : null}
            </div>

            {error ? <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

            <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
              Join Classroom
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
