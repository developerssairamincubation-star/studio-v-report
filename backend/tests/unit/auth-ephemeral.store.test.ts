import {
  assertForgotPasswordAllowed,
  clearPasswordResetTokensForUser,
  findPasswordResetUserId,
  issuePasswordResetToken,
  resetAuthEphemeralStateForTests,
} from '../../src/modules/auth/auth-ephemeral.store';
import { TooManyRequestsError } from '../../src/shared/errors';

describe('auth-ephemeral.store', () => {
  beforeEach(() => {
    resetAuthEphemeralStateForTests();
  });

  it('keeps only the latest password reset token for a user', async () => {
    const first = await issuePasswordResetToken('user-1');
    const second = await issuePasswordResetToken('user-1');

    await expect(findPasswordResetUserId(first.token)).resolves.toBeNull();
    await expect(findPasswordResetUserId(second.token)).resolves.toBe('user-1');
  });

  it('clears password reset tokens for a user', async () => {
    const resetToken = await issuePasswordResetToken('user-2');

    await clearPasswordResetTokensForUser('user-2');

    await expect(findPasswordResetUserId(resetToken.token)).resolves.toBeNull();
  });

  it('rate limits forgot-password attempts per email', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(assertForgotPasswordAllowed('student@example.com')).resolves.toBeUndefined();
    }

    await expect(assertForgotPasswordAllowed('student@example.com')).rejects.toBeInstanceOf(
      TooManyRequestsError,
    );
  });
});
