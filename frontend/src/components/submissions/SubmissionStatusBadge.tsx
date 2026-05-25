import { Badge } from '@/components/ui/badge';
import type { SubmissionStatus } from '@/lib/types/submission.types';

const STATUS_CONFIG: Record<SubmissionStatus, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'muted' | 'outline' }> = {
  pending: { label: 'Pending', variant: 'outline' },
  queued: { label: 'Queued', variant: 'muted' },
  transcribing: { label: 'Transcribing', variant: 'warning' },
  analyzing: { label: 'Analyzing', variant: 'warning' },
  scoring: { label: 'Scoring', variant: 'warning' },
  evaluated: { label: 'Evaluated', variant: 'default' },
  graded: { label: 'Graded', variant: 'success' },
  failed: { label: 'Failed', variant: 'danger' },
};

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
