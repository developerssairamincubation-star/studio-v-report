import crypto from 'crypto';

import jwt from 'jsonwebtoken';

import { config } from '../../config/app.config';
import type { AccessTokenPayload } from '../types/common.types';

export function generateAccessToken(payload: Omit<AccessTokenPayload, 'jti'>): string {
  return jwt.sign(
    {
      ...payload,
      jti: crypto.randomUUID(),
    },
    config.JWT_ACCESS_SECRET,
    {
      expiresIn: config.JWT_ACCESS_EXPIRY as jwt.SignOptions['expiresIn'],
      algorithm: 'HS256',
    },
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, config.JWT_ACCESS_SECRET) as AccessTokenPayload;
}

export function generateRefreshToken(): { raw: string; hash: string } {
  const rawBytes = crypto.randomBytes(32);
  const raw = rawBytes.toString('base64url');
  const hash = crypto.createHash('sha256').update(rawBytes).digest('hex');
  return { raw, hash };
}

export function hashRefreshToken(token: string): string {
  const buffer = Buffer.from(token, 'base64url');
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function generatePasswordResetToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashPasswordResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hmacEmail(email: string): string {
  return crypto
    .createHmac('sha256', config.JWT_ACCESS_SECRET)
    .update(email.toLowerCase().trim())
    .digest('hex');
}

export function generateJoinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(6))
    .map((byte) => alphabet[byte % alphabet.length])
    .join('');
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.').slice(0, 255);
}

export function sanitizeText(input: string): string {
  return input.replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
}
