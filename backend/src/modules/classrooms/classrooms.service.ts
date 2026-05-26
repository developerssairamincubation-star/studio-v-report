import { config } from '../../config/app.config';
import { logger } from '../../config/logger';
import { sendClassroomInvitationEmail } from '../../shared/email/email.service';
import { addDays } from '../../shared/utils/date.util';
import { generateJoinCode, generateInviteToken, hmacEmail } from '../../shared/utils/crypto.util';
import { paginationParams } from '../../shared/utils/pagination.util';
import type { AuthenticatedUser, ClassroomStatus } from '../../shared/types/common.types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors';
import { findInstitutionById } from '../institutions/institutions.repository';
import { findUserById as findManagedUser } from '../users/users.repository';
import { findUserByEmail } from '../auth/auth.repository';
import {
  addOrRestoreMember,
  countActiveStudents,
  getMembership,
  listActiveMembers,
  softRemoveMember,
} from '../classroom-members/members.repository';
import {
  createInvitation,
  findPendingInvitationByHash,
  listInvitationsByClassroom,
  revokeInvitation,
} from '../invitations/invitations.repository';
import {
  createClassroom,
  findClassroomById,
  findClassroomByJoinCode,
  listAvailableTeachersForClassroom,
  listClassroomsForInstitution,
  listClassroomsForStaff,
  listClassroomsForStudent,
  listClassroomsForSuperAdmin,
  resetJoinCode,
  updateClassroom,
  updateClassroomStatus,
} from './classrooms.repository';

function ensureSameInstitution(user: AuthenticatedUser, institutionId: string) {
  if (user.role === 'super_admin') {
    return;
  }

  if (user.institutionId !== institutionId) {
    throw new ForbiddenError('Cross-tenant access denied');
  }
}

export async function getClassroomAccessContext(classroomId: string, actor: AuthenticatedUser) {
  const classroom = await findClassroomById(classroomId);

  if (!classroom) {
    throw new NotFoundError('Classroom not found');
  }

  const membership = await getMembership(classroomId, actor.id);
  const isCoordinator = classroom.coordinatorId === actor.id;
  const isTeacher = membership?.role === 'teacher' && !membership.removedAt;
  const isStudent = membership?.role === 'student' && !membership.removedAt;
  const isInstitutionAdmin = actor.role === 'admin' && actor.institutionId === classroom.institutionId;
  const isSuperAdmin = actor.role === 'super_admin';
  const canView = isSuperAdmin || isInstitutionAdmin || isCoordinator || isTeacher || isStudent;

  return {
    classroom,
    membership,
    isCoordinator,
    isTeacher,
    isStudent,
    isInstitutionAdmin,
    isSuperAdmin,
    canView,
  };
}

export async function assertCanViewClassroom(classroomId: string, actor: AuthenticatedUser) {
  const context = await getClassroomAccessContext(classroomId, actor);

  if (!context.canView) {
    throw new ForbiddenError('You are not allowed to view this classroom');
  }

  return context;
}

export async function assertCoordinatorAccess(classroomId: string, actor: AuthenticatedUser) {
  const context = await getClassroomAccessContext(classroomId, actor);

  if (!context.isCoordinator && !context.isSuperAdmin) {
    throw new ForbiddenError('Only the classroom coordinator can perform this action');
  }

  return context;
}

export async function assertTeacherOrCoordinatorAccess(classroomId: string, actor: AuthenticatedUser) {
  const context = await getClassroomAccessContext(classroomId, actor);

  if (!context.isCoordinator && !context.isTeacher && !context.isSuperAdmin) {
    throw new ForbiddenError('Teacher or coordinator access required');
  }

  return context;
}

export async function listAccessibleClassrooms(
  actor: AuthenticatedUser,
  query: Record<string, string | undefined>,
) {
  const pagination = paginationParams(query);
  const status = query.status as ClassroomStatus | undefined;
  const academicYear = query.academicYear;
  const sortBy = query.sortBy as 'name' | 'created' | 'academicYear' | undefined;
  const listParams = { ...pagination, status, academicYear, sortBy };

  if (actor.role === 'super_admin') {
    return listClassroomsForSuperAdmin({
      ...listParams,
      institutionId: query.institutionId,
    });
  }

  if (actor.role === 'admin') {
    return listClassroomsForInstitution({
      institutionId: actor.institutionId!,
      ...listParams,
    });
  }

  if (actor.role === 'staff') {
    return listClassroomsForStaff({
      userId: actor.id,
      institutionId: actor.institutionId!,
      ...listParams,
    });
  }

  return listClassroomsForStudent({
    userId: actor.id,
    institutionId: actor.institutionId!,
    ...listParams,
  });
}

export async function createNewClassroom(
  actor: AuthenticatedUser,
  body: {
    name: string;
    subjectCode?: string | null;
    description?: string | null;
    academicYear?: string | null;
    institutionId?: string;
    coordinatorId?: string;
  },
) {
  let institutionId = actor.institutionId;
  let coordinatorId = actor.id;

  if (actor.role === 'super_admin') {
    if (!body.institutionId || !body.coordinatorId) {
      throw new BadRequestError(
        'super_admin must supply institutionId and coordinatorId when creating a classroom',
      );
    }

    institutionId = body.institutionId;
    coordinatorId = body.coordinatorId;
  } else if (actor.role === 'admin') {
    if (!body.coordinatorId) {
      throw new BadRequestError(
        'admin must supply coordinatorId when creating a classroom',
      );
    }

    coordinatorId = body.coordinatorId;
  } else if (actor.role !== 'staff') {
    throw new ForbiddenError('Only staff, admins, or super admins can create classrooms');
  }

  if (!institutionId) {
    throw new BadRequestError('institutionId is required');
  }

  const institution = await findInstitutionById(institutionId);
  if (!institution || !institution.isActive) {
    throw new BadRequestError('Institution is not available for classroom creation');
  }

  const coordinator = await findManagedUser(coordinatorId);
  if (!coordinator || coordinator.deletedAt) {
    throw new NotFoundError('Coordinator user not found');
  }

  if (coordinator.role !== 'staff') {
    throw new BadRequestError('Coordinator must be a staff user');
  }

  if (coordinator.institutionId !== institutionId) {
    throw new BadRequestError('Coordinator must belong to the same institution');
  }

  return createClassroom({
    coordinatorId,
    institutionId,
    name: body.name,
    subjectCode: body.subjectCode ?? null,
    description: body.description ?? null,
    academicYear: body.academicYear ?? institution.currentAcademicYear ?? null,
    joinCode: generateJoinCode(),
    actorId: actor.id,
  });
}

export async function getClassroomDetail(actor: AuthenticatedUser, classroomId: string) {
  const context = await assertCanViewClassroom(classroomId, actor);
  const activeStudentCount = await countActiveStudents(classroomId);

  return {
    ...context.classroom,
    metrics: {
      activeStudentCount,
    },
  };
}

export async function patchClassroom(
  actor: AuthenticatedUser,
  classroomId: string,
  body: {
    name?: string;
    subjectCode?: string | null;
    description?: string | null;
    academicYear?: string | null;
  },
) {
  await assertCoordinatorAccess(classroomId, actor);

  const updated = await updateClassroom(classroomId, {
    ...body,
    actorId: actor.id,
  });

  if (!updated) {
    throw new NotFoundError('Classroom not found');
  }

  return updated;
}

export async function transitionClassroomStatus(
  actor: AuthenticatedUser,
  classroomId: string,
  status: ClassroomStatus,
) {
  await assertCoordinatorAccess(classroomId, actor);
  const updated = await updateClassroomStatus(classroomId, status, actor.id);

  if (!updated) {
    throw new NotFoundError('Classroom not found');
  }

  return updated;
}

export async function regenerateJoinCode(actor: AuthenticatedUser, classroomId: string) {
  await assertCoordinatorAccess(classroomId, actor);
  const updated = await resetJoinCode(classroomId, generateJoinCode(), actor.id);

  if (!updated) {
    throw new NotFoundError('Classroom not found');
  }

  return updated;
}

export async function joinClassroomByCode(actor: AuthenticatedUser, joinCode: string) {
  if (actor.role !== 'student') {
    throw new ForbiddenError('Only student accounts can join with a classroom join code');
  }

  const classroom = await findClassroomByJoinCode(joinCode);
  if (!classroom) {
    throw new NotFoundError('Join code not found');
  }

  ensureSameInstitution(actor, classroom.institutionId);

  if (classroom.status !== 'active') {
    throw new BadRequestError('This classroom is not accepting new students');
  }

  const membership = await addOrRestoreMember({
    classroomId: classroom.id,
    userId: actor.id,
    role: 'student',
    actorId: actor.id,
  });

  return {
    classroom,
    membership,
  };
}

export async function listMembersForClassroom(actor: AuthenticatedUser, classroomId: string) {
  const context = await assertCanViewClassroom(classroomId, actor);
  const members = await listActiveMembers(classroomId);

  return {
    coordinator: {
      id: context.classroom.coordinatorId,
      fullName: context.classroom.coordinatorName,
      email: context.classroom.coordinatorEmail,
    },
    teachers: members
      .filter((member) => member.role === 'teacher')
      .map((member) => ({
        id: member.userId,
        fullName: member.fullName,
        email: member.email,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
    students: members
      .filter((member) => member.role === 'student')
      .map((member) => ({
        id: member.userId,
        fullName: member.fullName,
        email: member.email,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
  };
}

export async function addTeacherToClassroom(
  actor: AuthenticatedUser,
  classroomId: string,
  userId: string,
) {
  const context = await assertCoordinatorAccess(classroomId, actor);
  const user = await findManagedUser(userId);

  if (!user || user.deletedAt) {
    throw new NotFoundError('Teacher user not found');
  }

  if (user.role !== 'staff') {
    throw new BadRequestError('Only staff users can be added as teacher members');
  }

  if (user.institutionId !== context.classroom.institutionId) {
    throw new ForbiddenError('Teacher must belong to the same institution');
  }

  if (user.id === context.classroom.coordinatorId) {
    throw new ConflictError('The coordinator is already assigned to this classroom');
  }

  return addOrRestoreMember({
    classroomId,
    userId,
    role: 'teacher',
    actorId: actor.id,
  });
}

export async function removeTeacherFromClassroom(
  actor: AuthenticatedUser,
  classroomId: string,
  userId: string,
) {
  const context = await assertCoordinatorAccess(classroomId, actor);

  if (userId === context.classroom.coordinatorId) {
    throw new BadRequestError('Use classroom reassignment for coordinators; they are not teacher members');
  }

  const membership = await getMembership(classroomId, userId);
  if (!membership || membership.removedAt || membership.role !== 'teacher') {
    throw new NotFoundError('Teacher member not found');
  }

  await softRemoveMember({
    classroomId,
    userId,
    actorId: actor.id,
  });

  return { removed: true };
}

export async function removeStudentFromClassroom(
  actor: AuthenticatedUser,
  classroomId: string,
  userId: string,
) {
  await assertTeacherOrCoordinatorAccess(classroomId, actor);

  const membership = await getMembership(classroomId, userId);
  if (!membership || membership.removedAt || membership.role !== 'student') {
    throw new NotFoundError('Student member not found');
  }

  await softRemoveMember({
    classroomId,
    userId,
    actorId: actor.id,
  });

  return { removed: true };
}

export async function deleteClassroom(actor: AuthenticatedUser, classroomId: string) {
  return transitionClassroomStatus(actor, classroomId, 'deleted');
}

export async function listAvailableTeachers(actor: AuthenticatedUser, classroomId: string) {
  const context = await assertCoordinatorAccess(classroomId, actor);
  return listAvailableTeachersForClassroom(classroomId, context.classroom.institutionId);
}

export async function sendClassroomInvitations(
  actor: AuthenticatedUser,
  classroomId: string,
  emails: string[],
) {
  const context = await assertTeacherOrCoordinatorAccess(classroomId, actor);

  if (context.classroom.status !== 'active') {
    throw new BadRequestError('Invitations can only be sent for active classrooms');
  }

  const institution = await findInstitutionById(context.classroom.institutionId);
  let queued = 0;
  let skipped = 0;
  const skippedReasons: Array<{ email: string; reason: string }> = [];

  for (const email of emails) {
    const emailHash = hmacEmail(email);
    const duplicate = await findPendingInvitationByHash(classroomId, emailHash);

    if (duplicate) {
      skipped += 1;
      skippedReasons.push({ email, reason: 'already_invited' });
      continue;
    }

    const existingAccount = await findUserByEmail(email);
    if (existingAccount && !existingAccount.deletedAt) {
      skipped += 1;
      skippedReasons.push({ email, reason: 'account_exists' });
      continue;
    }

    const token = generateInviteToken();
    const expiresAt = addDays(new Date(), config.INVITE_TOKEN_EXPIRY_DAYS);
    const invitation = await createInvitation({
      classroomId,
      email,
      emailHash,
      token,
      invitedBy: actor.id,
      expiresAt,
    });

    try {
      await sendClassroomInvitationEmail({
        to: email,
        classroomName: context.classroom.name,
        institutionName: institution?.name ?? null,
        invitationToken: token,
        expiresAt,
      });

      queued += 1;
    } catch (error) {
      await revokeInvitation(invitation.id);
      skipped += 1;
      skippedReasons.push({ email, reason: 'delivery_failed' });
      logger.error(
        { err: error, classroomId, invitationId: invitation.id },
        'Failed to send classroom invitation email',
      );
    }
  }

  return {
    queued,
    skipped,
    skippedReasons,
  };
}

export async function listClassroomInvitations(actor: AuthenticatedUser, classroomId: string) {
  await assertTeacherOrCoordinatorAccess(classroomId, actor);
  return listInvitationsByClassroom(classroomId);
}

export async function revokeClassroomInvitation(
  actor: AuthenticatedUser,
  invitationId: string,
) {
  const invitation = await listInvitationsByClassroomAccess(actor, invitationId);
  const revoked = await revokeInvitation(invitationId);

  if (!revoked) {
    throw new BadRequestError('Only pending invitations can be revoked');
  }

  return {
    ...revoked,
    classroomId: invitation.classroomId,
  };
}

async function listInvitationsByClassroomAccess(actor: AuthenticatedUser, invitationId: string) {
  const { findInvitationById } = await import('../invitations/invitations.repository');
  const invitation = await findInvitationById(invitationId);

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  await assertTeacherOrCoordinatorAccess(invitation.classroomId, actor);
  return invitation;
}
