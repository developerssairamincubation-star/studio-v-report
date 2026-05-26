import { NotFoundError } from '../../shared/errors';
import { paginationParams } from '../../shared/utils/pagination.util';
import {
  createInstitution,
  findInstitutionById,
  getInstitutionMetrics,
  listInstitutions,
  updateInstitution,
} from './institutions.repository';

export async function getInstitutions(query: Record<string, string | undefined>) {
  const pagination = paginationParams(query);
  const isActive = query.isActive ? query.isActive === 'true' : undefined;

  return listInstitutions({
    ...pagination,
    isActive,
  });
}

export async function createInstitutionRecord(
  body: {
    name: string;
    domain?: string | null;
    storageBucketName?: string | null;
  },
  actorId: string,
) {
  return createInstitution({
    name: body.name,
    domain: body.domain ?? null,
    storageBucketName: body.storageBucketName ?? null,
    actorId,
  });
}

export async function getInstitution(id: string) {
  const institution = await findInstitutionById(id);
  if (!institution) {
    throw new NotFoundError('Institution not found');
  }

  return institution;
}

export async function patchInstitution(
  id: string,
  body: {
    name?: string;
    domain?: string | null;
    storageBucketName?: string | null;
    currentAcademicYear?: string | null;
    isActive?: boolean;
  },
  actorId: string,
) {
  const institution = await updateInstitution(id, {
    ...body,
    actorId,
  });

  if (!institution) {
    throw new NotFoundError('Institution not found');
  }

  return institution;
}

export async function deactivateInstitution(id: string, actorId: string) {
  return patchInstitution(id, { isActive: false }, actorId);
}

export async function getInstitutionMetricsSummary(
  id: string,
  query: Record<string, string | undefined>,
) {
  const institution = await findInstitutionById(id);
  if (!institution) {
    throw new NotFoundError('Institution not found');
  }

  const academicYear = query.academicYear ?? institution.currentAcademicYear ?? undefined;
  const metrics = await getInstitutionMetrics(id, academicYear);

  return {
    ...metrics,
    academicYear: academicYear ?? null,
  };
}
