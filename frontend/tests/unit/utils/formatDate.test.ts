import { describe, expect, it } from 'vitest';

import { formatDate } from '@/lib/utils/formatDate';

describe('formatDate utilities', () => {
  it('returns a dash for empty values', () => {
    expect(formatDate(null)).toBe('—');
  });
});
