import {
  S3Client,
  PutObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../../lib/config.js";
import { createReadStream } from "node:fs";
export const storage = new S3Client({
  endpoint: config.S3_ENDPOINT,
  region: config.S3_REGION,
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
  credentials: {
    accessKeyId: config.S3_ACCESS_KEY_ID,
    secretAccessKey: config.S3_SECRET_ACCESS_KEY,
  },
});
export async function checkStorage() {
  await storage.send(new HeadBucketCommand({ Bucket: config.S3_BUCKET }));
}
export async function initialiseStorage() {
  try {
    await checkStorage();
  } catch (error) {
    if (
      config.NODE_ENV === "production" ||
      !["localhost", "127.0.0.1"].includes(
        new URL(config.S3_ENDPOINT).hostname,
      ) ||
      (error as { $metadata?: { httpStatusCode?: number } }).$metadata
        ?.httpStatusCode !== 404
    )
      throw error;
    await storage.send(new CreateBucketCommand({ Bucket: config.S3_BUCKET }));
  }
}
export async function storeFile(
  key: string,
  path: string,
  contentType: string,
  size: number,
) {
  await storage.send(
    new PutObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: key,
      Body: createReadStream(path),
      ContentType: contentType,
      ContentLength: size,
    }),
  );
}
export async function storePreview(key: string, buffer: Buffer) {
  await storage.send(
    new PutObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: "image/webp",
    }),
  );
}
export async function deleteStored(key: string) {
  await storage.send(
    new DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: key }),
  );
}
export async function signedDownload(
  key: string,
  filename: string,
  preview = false,
) {
  return getSignedUrl(
    storage,
    new GetObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: key,
      ResponseContentDisposition: preview
        ? "inline"
        : `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    }),
    { expiresIn: 300 },
  );
}
export async function storedImage(key: string) {
  return storage.send(
    new GetObjectCommand({ Bucket: config.S3_BUCKET, Key: key }),
  );
}
