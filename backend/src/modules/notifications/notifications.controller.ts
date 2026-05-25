import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as notificationsService from './notifications.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit ?? 20);
  const offset = Number(req.query.offset ?? 0);
  const result = await notificationsService.listNotifications(req.user!, { limit, offset });

  return sendSuccess(res, result.rows, 200, {
    total: result.total,
    unreadCount: result.unreadCount,
    limit,
    offset,
    hasMore: offset + result.rows.length < result.total,
  });
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const notification = await notificationsService.markRead(req.user!, req.params.id as string);
  return sendSuccess(res, notification);
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  const result = await notificationsService.markAllRead(req.user!);
  return sendSuccess(res, result);
});
