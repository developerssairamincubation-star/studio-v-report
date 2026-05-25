export function paginationParams(query: Record<string, string | undefined>) {
  const limit = Math.min(Number.parseInt(query.limit ?? '20', 10), 100);
  const offset = Number.parseInt(query.offset ?? '0', 10);

  return {
    limit: Number.isNaN(limit) ? 20 : Math.max(limit, 1),
    offset: Number.isNaN(offset) ? 0 : Math.max(offset, 0),
  };
}
