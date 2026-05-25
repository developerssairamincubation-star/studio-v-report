import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as assignmentsService from './assignments.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const assignments = await assignmentsService.listAssignments(
    req.user!,
    req.params.classroomId as string,
  );
  return sendSuccess(res, assignments);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const assignment = await assignmentsService.createAssignmentRecord(
    req.user!,
    req.params.classroomId as string,
    req.body,
  );

  return sendSuccess(res, assignment, 201);
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const assignment = await assignmentsService.getAssignmentDetail(req.user!, req.params.id as string);
  return sendSuccess(res, assignment);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const assignment = await assignmentsService.patchAssignment(
    req.user!,
    req.params.id as string,
    req.body,
  );
  return sendSuccess(res, assignment);
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const assignment = await assignmentsService.transitionAssignmentStatus(
    req.user!,
    req.params.id as string,
    req.body.status,
  );

  return sendSuccess(res, assignment);
});

export const updateDeadline = asyncHandler(async (req: Request, res: Response) => {
  const assignment = await assignmentsService.extendAssignmentDeadline(
    req.user!,
    req.params.id as string,
    req.body.deadline,
  );

  return sendSuccess(res, assignment);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const result = await assignmentsService.removeAssignment(req.user!, req.params.id as string);
  return sendSuccess(res, result);
});

export const listRubric = asyncHandler(async (req: Request, res: Response) => {
  const rubric = await assignmentsService.listRubric(req.user!, req.params.id as string);
  return sendSuccess(res, rubric);
});

export const addRubricCriterion = asyncHandler(async (req: Request, res: Response) => {
  const criterion = await assignmentsService.addRubricCriterionRecord(
    req.user!,
    req.params.id as string,
    req.body,
  );

  return sendSuccess(res, criterion, 201);
});

export const updateRubricCriterion = asyncHandler(async (req: Request, res: Response) => {
  const criterion = await assignmentsService.patchRubricCriterionRecord(
    req.user!,
    req.params.id as string,
    req.params.criterionId as string,
    req.body,
  );

  return sendSuccess(res, criterion);
});

export const removeRubricCriterion = asyncHandler(async (req: Request, res: Response) => {
  const result = await assignmentsService.removeRubricCriterionRecord(
    req.user!,
    req.params.id as string,
    req.params.criterionId as string,
  );

  return sendSuccess(res, result);
});

export const replaceRubric = asyncHandler(async (req: Request, res: Response) => {
  const rubric = await assignmentsService.replaceRubric(
    req.user!,
    req.params.id as string,
    req.body.rubricCriteria,
  );

  return sendSuccess(res, rubric);
});

export const listAttachments = asyncHandler(async (req: Request, res: Response) => {
  const attachments = await assignmentsService.listAttachments(req.user!, req.params.id as string);
  return sendSuccess(res, attachments);
});

export const createUploadUrl = asyncHandler(async (req: Request, res: Response) => {
  const result = await assignmentsService.createAttachmentUploadUrl(
    req.user!,
    req.params.id as string,
    req.body,
  );
  return sendSuccess(res, result, 201);
});

export const confirmUpload = asyncHandler(async (req: Request, res: Response) => {
  const attachment = await assignmentsService.confirmAttachmentUpload(
    req.user!,
    req.params.id as string,
    req.params.attachmentId as string,
    req.body,
  );

  return sendSuccess(res, attachment, 201);
});

export const createDownloadUrl = asyncHandler(async (req: Request, res: Response) => {
  const result = await assignmentsService.createAttachmentDownloadUrl(
    req.user!,
    req.params.id as string,
    req.params.attachmentId as string,
  );

  return sendSuccess(res, result);
});

export const removeAttachment = asyncHandler(async (req: Request, res: Response) => {
  const result = await assignmentsService.removeAttachment(
    req.user!,
    req.params.id as string,
    req.params.attachmentId as string,
  );

  return sendSuccess(res, result);
});
