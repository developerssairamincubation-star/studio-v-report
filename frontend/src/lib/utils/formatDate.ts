import { format, formatDistanceToNowStrict, isPast, parseISO } from 'date-fns';

function asDate(value: string | Date | null | undefined) {
  if (!value) {
    return null;
  }

  return value instanceof Date ? value : parseISO(value);
}

export function formatDate(value: string | Date | null | undefined, pattern = 'dd MMM yyyy') {
  const date = asDate(value);
  if (!date) {
    return '—';
  }

  return format(date, pattern);
}

export function formatDateTime(value: string | Date | null | undefined) {
  return formatDate(value, "dd MMM yyyy, hh:mm a");
}

export function formatRelativeDeadline(value: string | Date | null | undefined) {
  const date = asDate(value);
  if (!date) {
    return 'No deadline';
  }

  if (isPast(date)) {
    return 'Overdue';
  }

  return `${formatDistanceToNowStrict(date)} left`;
}

export function toDateTimeLocal(value: string | Date | null | undefined) {
  const date = asDate(value);
  if (!date) {
    return '';
  }

  return format(date, "yyyy-MM-dd'T'HH:mm");
}
