import { beforeEach, describe, expect, it } from 'vitest';

import { useAuthStore } from '@/lib/stores/auth.store';

describe('auth.store', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('stores and clears the session', () => {
    useAuthStore.getState().setSession(
      {
        id: 'user-1',
        email: 'teacher@example.com',
        fullName: 'Teacher Example',
        role: 'staff',
        institutionId: 'inst-1',
      },
      'token-123',
    );

    expect(useAuthStore.getState().user?.email).toBe('teacher@example.com');
    expect(useAuthStore.getState().accessToken).toBe('token-123');

    useAuthStore.getState().clearSession();

    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
});
