import { describe, expect, it } from 'vitest';

import { can } from '@/lib/utils/roleHelpers';

describe('roleHelpers', () => {
  it('allows staff to create assignments', () => {
    expect(can('staff', 'assignment:create')).toBe(true);
  });

  it('prevents students from managing users', () => {
    expect(can('student', 'user:manage')).toBe(false);
  });
});
