import type { AuthenticatedUser } from '../../shared/types/common.types';

import * as classroomsService from '../classrooms/classrooms.service';

export async function listMembers(actor: AuthenticatedUser, classroomId: string) {
  return classroomsService.listMembersForClassroom(actor, classroomId);
}

export async function addTeacher(actor: AuthenticatedUser, classroomId: string, userId: string) {
  return classroomsService.addTeacherToClassroom(actor, classroomId, userId);
}

export async function removeTeacher(actor: AuthenticatedUser, classroomId: string, userId: string) {
  return classroomsService.removeTeacherFromClassroom(actor, classroomId, userId);
}

export async function removeStudent(actor: AuthenticatedUser, classroomId: string, userId: string) {
  return classroomsService.removeStudentFromClassroom(actor, classroomId, userId);
}
