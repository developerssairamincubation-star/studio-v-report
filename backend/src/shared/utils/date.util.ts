export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function secondsUntil(date: Date): number {
  return Math.max(Math.ceil((date.getTime() - Date.now()) / 1000), 1);
}
