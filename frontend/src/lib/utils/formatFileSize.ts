const units = ['B', 'KB', 'MB', 'GB'];

export function formatFileSize(value: number | string | null | undefined) {
  if (value === null || value === undefined) {
    return '—';
  }

  let size = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(size) || size < 0) {
    return '—';
  }

  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }

  return `${size.toFixed(size >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}
