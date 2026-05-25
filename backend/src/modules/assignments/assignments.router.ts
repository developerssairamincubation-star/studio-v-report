import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as assignmentsController from './assignments.controller';
import {
  assignmentIdAliasParamsSchema,
  assignmentIdParamsSchema,
  attachmentParamsSchema,
  confirmUploadSchema,
  createAssignmentSchema,
  criterionParamsSchema,
  replaceRubricSchema,
  rubricCriterionSchema,
  updateAssignmentSchema,
  updateAssignmentStatusSchema,
  updateDeadlineSchema,
  uploadUrlSchema,
} from './assignments.schema';

export const assignmentsRouter = Router();

assignmentsRouter.get(
  '/classrooms/:classroomId/assignments',
  authenticate,
  validate({ params: assignmentIdAliasParamsSchema }),
  assignmentsController.list,
);

assignmentsRouter.post(
  '/classrooms/:classroomId/assignments',
  authenticate,
  validate({ params: assignmentIdAliasParamsSchema, body: createAssignmentSchema }),
  assignmentsController.create,
);

assignmentsRouter.get(
  '/assignments/:id',
  authenticate,
  validate({ params: assignmentIdParamsSchema }),
  assignmentsController.detail,
);

assignmentsRouter.patch(
  '/assignments/:id',
  authenticate,
  validate({ params: assignmentIdParamsSchema, body: updateAssignmentSchema }),
  assignmentsController.update,
);

assignmentsRouter.patch(
  '/assignments/:id/status',
  authenticate,
  validate({ params: assignmentIdParamsSchema, body: updateAssignmentStatusSchema }),
  assignmentsController.updateStatus,
);

assignmentsRouter.patch(
  '/assignments/:id/deadline',
  authenticate,
  validate({ params: assignmentIdParamsSchema, body: updateDeadlineSchema }),
  assignmentsController.updateDeadline,
);

assignmentsRouter.delete(
  '/assignments/:id',
  authenticate,
  validate({ params: assignmentIdParamsSchema }),
  assignmentsController.remove,
);

assignmentsRouter.get(
  '/assignments/:id/rubric',
  authenticate,
  validate({ params: assignmentIdParamsSchema }),
  assignmentsController.listRubric,
);

assignmentsRouter.post(
  '/assignments/:id/rubric',
  authenticate,
  validate({ params: assignmentIdParamsSchema, body: rubricCriterionSchema }),
  assignmentsController.addRubricCriterion,
);

assignmentsRouter.patch(
  '/assignments/:id/rubric/:criterionId',
  authenticate,
  validate({ params: criterionParamsSchema, body: rubricCriterionSchema.partial() }),
  assignmentsController.updateRubricCriterion,
);

assignmentsRouter.delete(
  '/assignments/:id/rubric/:criterionId',
  authenticate,
  validate({ params: criterionParamsSchema }),
  assignmentsController.removeRubricCriterion,
);

assignmentsRouter.put(
  '/assignments/:id/rubric',
  authenticate,
  validate({ params: assignmentIdParamsSchema, body: replaceRubricSchema }),
  assignmentsController.replaceRubric,
);

assignmentsRouter.get(
  '/assignments/:id/attachments',
  authenticate,
  validate({ params: assignmentIdParamsSchema }),
  assignmentsController.listAttachments,
);

assignmentsRouter.post(
  '/assignments/:id/attachments/upload-url',
  authenticate,
  validate({ params: assignmentIdParamsSchema, body: uploadUrlSchema }),
  assignmentsController.createUploadUrl,
);

assignmentsRouter.post(
  '/assignments/:id/attachments/:attachmentId/confirm',
  authenticate,
  validate({ params: attachmentParamsSchema, body: confirmUploadSchema }),
  assignmentsController.confirmUpload,
);

assignmentsRouter.get(
  '/assignments/:id/attachments/:attachmentId/download-url',
  authenticate,
  validate({ params: attachmentParamsSchema }),
  assignmentsController.createDownloadUrl,
);

assignmentsRouter.delete(
  '/assignments/:id/attachments/:attachmentId',
  authenticate,
  validate({ params: attachmentParamsSchema }),
  assignmentsController.removeAttachment,
);
