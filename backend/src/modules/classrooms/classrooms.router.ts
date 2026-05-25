import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as membersController from '../classroom-members/members.controller';
import * as classroomsController from './classrooms.controller';
import {
  addTeacherSchema,
  classroomIdParamsSchema,
  createClassroomSchema,
  joinClassroomSchema,
  listClassroomsQuerySchema,
  updateClassroomSchema,
  updateClassroomStatusSchema,
  userIdParamsSchema,
} from './classrooms.schema';

export const classroomsRouter = Router();

classroomsRouter.post(
  '/classrooms/join',
  authenticate,
  validate(joinClassroomSchema),
  classroomsController.join,
);

classroomsRouter.get(
  '/classrooms',
  authenticate,
  validate({ query: listClassroomsQuerySchema }),
  classroomsController.list,
);

classroomsRouter.post(
  '/classrooms',
  authenticate,
  validate(createClassroomSchema),
  classroomsController.create,
);

classroomsRouter.get(
  '/classrooms/:id',
  authenticate,
  validate({ params: classroomIdParamsSchema }),
  classroomsController.detail,
);

classroomsRouter.patch(
  '/classrooms/:id',
  authenticate,
  validate({ params: classroomIdParamsSchema, body: updateClassroomSchema }),
  classroomsController.update,
);

classroomsRouter.patch(
  '/classrooms/:id/status',
  authenticate,
  validate({ params: classroomIdParamsSchema, body: updateClassroomStatusSchema }),
  classroomsController.updateStatus,
);

classroomsRouter.post(
  '/classrooms/:id/join-code/reset',
  authenticate,
  validate({ params: classroomIdParamsSchema }),
  classroomsController.resetJoinCode,
);

classroomsRouter.delete(
  '/classrooms/:id',
  authenticate,
  validate({ params: classroomIdParamsSchema }),
  classroomsController.remove,
);

classroomsRouter.get(
  '/classrooms/:id/members',
  authenticate,
  validate({ params: classroomIdParamsSchema }),
  membersController.list,
);

classroomsRouter.get(
  '/classrooms/:id/available-teachers',
  authenticate,
  validate({ params: classroomIdParamsSchema }),
  classroomsController.availableTeachers,
);

classroomsRouter.post(
  '/classrooms/:id/teachers',
  authenticate,
  validate({ params: classroomIdParamsSchema, body: addTeacherSchema }),
  membersController.addTeacher,
);

classroomsRouter.delete(
  '/classrooms/:id/teachers/:userId',
  authenticate,
  validate({ params: classroomIdParamsSchema.merge(userIdParamsSchema) }),
  membersController.removeTeacher,
);

classroomsRouter.delete(
  '/classrooms/:id/students/:userId',
  authenticate,
  validate({ params: classroomIdParamsSchema.merge(userIdParamsSchema) }),
  membersController.removeStudent,
);
