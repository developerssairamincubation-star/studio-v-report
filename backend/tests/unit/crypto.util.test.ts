import {
  generateJoinCode,
  generatePasswordResetToken,
  generateRefreshToken,
  hashPasswordResetToken,
  hashRefreshToken,
  sanitizeFileName,
} from '../../src/shared/utils/crypto.util';

describe('crypto.util', () => {
  it('hashes refresh tokens consistently', () => {
    const token = generateRefreshToken();

    expect(hashRefreshToken(token.raw)).toBe(token.hash);
  });

  it('hashes password reset tokens consistently', () => {
    const token = generatePasswordResetToken();

    expect(hashPasswordResetToken(token)).toHaveLength(64);
    expect(hashPasswordResetToken(token)).toBe(hashPasswordResetToken(token));
  });

  it('generates join codes with the expected alphabet and length', () => {
    const code = generateJoinCode();

    expect(code).toHaveLength(6);
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
  });

  it('sanitizes unsafe file names', () => {
    expect(sanitizeFileName('../unsafe file?.pdf')).toBe('._unsafe_file_.pdf');
  });
});
