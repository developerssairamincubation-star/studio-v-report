import type { Request, Response } from 'express';

import { config } from '../../config/app.config';
import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as authService from './auth.service';

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: `${config.API_PREFIX}/auth`,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie('refresh_token', {
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: 'strict',
    path: `${config.API_PREFIX}/auth`,
  });
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.registerStudent(req.body, {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent') ?? null,
  });

  setRefreshCookie(res, result.refreshToken);
  return sendSuccess(
    res,
    {
      user: result.user,
      accessToken: result.accessToken,
    },
    201,
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body, {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent') ?? null,
  });

  setRefreshCookie(res, result.refreshToken);
  return sendSuccess(res, {
    user: result.user,
    accessToken: result.accessToken,
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.refreshSession(req.cookies.refresh_token as string | undefined, {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent') ?? null,
  });

  setRefreshCookie(res, result.refreshToken);
  return sendSuccess(res, {
    user: result.user,
    accessToken: result.accessToken,
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.cookies.refresh_token as string | undefined);
  clearRefreshCookie(res);
  return sendSuccess(res, { loggedOut: true });
});

export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  await authService.logoutAll(req.user!.id);
  clearRefreshCookie(res);
  return sendSuccess(res, { loggedOutAll: true });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getCurrentUser(req.user!.id);
  return sendSuccess(res, user);
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.forgotPassword(req.body);
  return sendSuccess(res, {});
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.resetPassword(req.body);
  return sendSuccess(res, {});
});

export const googleLogin = asyncHandler(async (_req: Request, res: Response) => {
  await authService.googleLogin();
  return sendSuccess(res, {});
});
