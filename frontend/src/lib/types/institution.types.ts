export interface Institution {
  id: string;
  name: string;
  domain: string | null;
  storageBucketName: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface CreateInstitutionPayload {
  name: string;
  domain?: string | null;
  storageBucketName?: string | null;
}

export interface UpdateInstitutionPayload extends Partial<CreateInstitutionPayload> {
  isActive?: boolean;
}
