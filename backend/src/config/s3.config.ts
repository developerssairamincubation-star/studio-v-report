import * as fs from 'fs';

import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { PutObjectCommandInput } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { config } from './app.config';

export const s3Client = new S3Client({
  region: config.AWS_REGION,
  credentials: {
    accessKeyId: config.AWS_ACCESS_KEY_ID,
    secretAccessKey: config.AWS_SECRET_ACCESS_KEY,
    ...(config.AWS_SESSION_TOKEN ? { sessionToken: config.AWS_SESSION_TOKEN } : {}),
  },
  // AWS_S3_ENDPOINT is set for local MinIO dev; omit for real AWS
  ...(config.AWS_S3_ENDPOINT
    ? {
        endpoint: config.AWS_S3_ENDPOINT,
        forcePathStyle: true, // required for MinIO
      }
    : {}),
});

export function buildAttachmentStorageKey(params: {
  institutionId: string;
  assignmentId: string;
  attachmentId: string;
  fileName: string;
}): string {
  return `attachments/${params.institutionId}/${params.assignmentId}/${params.attachmentId}_${params.fileName}`;
}

export function buildScreenshotStorageKey(params: {
  submissionId: string;
  frameNumber: number;
}): string {
  return `screenshots/${params.submissionId}/frame_${String(params.frameNumber).padStart(2, '0')}.jpg`;
}

export function buildSubmissionStorageKey(params: {
  institutionId: string;
  assignmentId: string;
  studentId: string;
  fileName: string;
}): string {
  const safeFileName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  const ext = safeFileName.includes('.') ? safeFileName.split('.').pop() : 'mp4';
  return `submissions/${params.institutionId}/${params.assignmentId}/${params.studentId}/${Date.now()}.${ext}`;
}

export async function createUploadUrl(params: {
  bucket: string;
  key: string;
  mimeType?: string | null;
}): Promise<string> {
  return getSignedUrl(
    s3Client,
    new PutObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
      ContentType: params.mimeType ?? undefined,
    }),
    { expiresIn: config.PRESIGNED_UPLOAD_EXPIRY_SECONDS },
  );
}

export async function createDownloadUrl(params: {
  bucket: string;
  key: string;
}): Promise<string> {
  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
    }),
    { expiresIn: config.PRESIGNED_DOWNLOAD_EXPIRY_SECONDS },
  );
}

export async function uploadFileToS3(params: {
  bucket: string;
  key: string;
  filePath: string;
  contentType?: string;
}): Promise<void> {
  const body = fs.readFileSync(params.filePath);
  const input: PutObjectCommandInput = {
    Bucket: params.bucket,
    Key: params.key,
    Body: body,
    ContentType: params.contentType ?? 'image/jpeg',
  };
  await s3Client.send(new PutObjectCommand(input));
}

export async function deleteFromS3(params: { bucket: string; key: string }): Promise<void> {
  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
    }),
  );
}

export async function downloadFromS3(params: {
  bucket: string;
  key: string;
  destPath: string;
}): Promise<void> {
  const response = await s3Client.send(
    new GetObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
    }),
  );
  const stream = response.Body as NodeJS.ReadableStream | undefined;

  if (!stream) {
    throw new Error(`S3 object ${params.key} did not return a readable body`);
  }

  await new Promise<void>((resolve, reject) => {
    const writeStream = fs.createWriteStream(params.destPath);
    stream.pipe(writeStream);
    stream.on('error', reject);
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
  });
}
