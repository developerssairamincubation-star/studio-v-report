import { Router } from 'express';
import { z } from 'zod';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as gradesController from './grades.controller';
import {
  classroomGradesQuerySchema,
  createGradeSchema,
  submissionGradeParamsSchema,
} from './grades.schema';

export const gradesRouter = Router();

gradesRouter.post(
  '/submissions/:submissionId/grade',
  authenticate,
  validate({ params: submissionGradeParamsSchema, body: createGradeSchema }),
  gradesController.createGrade,
);

gradesRouter.get(
  '/submissions/:submissionId/grade',
  authenticate,
  validate({ params: submissionGradeParamsSchema }),
  gradesController.getGrade,
);

gradesRouter.get(
  '/classrooms/:classroomId/grades',
  authenticate,
  validate({
    params: z.object({ classroomId: z.string().uuid('Invalid classroom ID') }),
    query: classroomGradesQuerySchema,
  }),
  gradesController.classroomGrades,
);
