import { NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import * as classroomsService from '../classrooms/classrooms.service';
import { findInvitationByToken } from './invitations.repository';

export async function sendInvitations(
  actor: AuthenticatedUser,
  classroomId: string,
  emails: string[],
) {
  return classroomsService.sendClassroomInvitations(actor, classroomId, emails);
}

export async function listInvitations(actor: AuthenticatedUser, classroomId: string) {
  return classroomsService.listClassroomInvitations(actor, classroomId);
}

export async function revoke(actor: AuthenticatedUser, invitationId: string) {
  return classroomsService.revokeClassroomInvitation(actor, invitationId);
}

export async function validateInvitationToken(token: string) {
  const invitation = await findInvitationByToken(token);

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  return {
    id: invitation.id,
    classroomId: invitation.classroomId,
    email: invitation.email,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    acceptedAt: invitation.acceptedAt,
    isValid: invitation.status === 'pending' && invitation.expiresAt > new Date(),
  };
}
