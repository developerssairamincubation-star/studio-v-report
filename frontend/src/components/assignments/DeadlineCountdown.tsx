import { formatRelativeDeadline } from '@/lib/utils/formatDate';

export function DeadlineCountdown({ deadline, status }: { deadline: string; status?: string }) {
  if (status === 'closed' || status === 'archived') {
    return <span>Closed</span>;
  }

  return <span>{formatRelativeDeadline(deadline)}</span>;
}
