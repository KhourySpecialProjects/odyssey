import "server-only";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { Buffer } from "node:buffer";
import { writeFile, mkdir, unlink } from "node:fs/promises";
import path from "node:path";

/**
 * Raw image storage (S3, or public/uploads in local dev). NOT a "use server"
 * file, so none of this is reachable from a browser. It does no auth: callers
 * must have checked who is asking. `uploadImage` and `deleteImage` in
 * `lib/actions.ts` wrap it with a guard; the sign-in photo sync in
 * `lib/auth/options.ts` calls it directly because no session exists yet.
 */

export const isLocal = process.env.NODE_ENV === "development";
export const LOCAL_UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

export const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-2",
});

export type StoreResult =
  | { ok: true; error: null; url: string }
  | { ok: false; error: string; url: null };

export async function storeImage(file: File): Promise<StoreResult> {
  try {
    const fileName = `${crypto.randomUUID()}-${encodeURIComponent(file.name)}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    if (isLocal) {
      await mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
      await writeFile(path.join(LOCAL_UPLOADS_DIR, fileName), buffer);
      return { ok: true, error: null, url: `/uploads/${fileName}` };
    }

    const bucketName = process.env.AWS_S3_BUCKET_NAME!;
    const rootPath = process.env.AWS_S3_BUCKET_ROOT!;

    const response = await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: `${rootPath}/${fileName}`,
        Body: buffer,
        ContentType: file.type,
        CacheControl: "public, max-age=604800, immutable",
      }),
    );
    if (response["$metadata"].httpStatusCode != 200) {
      return { ok: false, error: "Failed to upload image.", url: null };
    }
    return {
      ok: true,
      error: null,
      url: `${process.env.AWS_S3_BUCKET_URL}/${rootPath}/${fileName}`,
    };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to upload image.",
      url: null,
    };
  }
}

export async function removeImage(
  fileName: string,
): Promise<{ ok: boolean; error: string | null }> {
  try {
    if (isLocal) {
      const resolved = path.resolve(LOCAL_UPLOADS_DIR, fileName);
      if (!resolved.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
        return { ok: false, error: "Invalid file path" };
      }
      await unlink(resolved);
      return { ok: true, error: null };
    }

    const response = await s3.send(
      new DeleteObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET_NAME!,
        Key: `${process.env.AWS_S3_BUCKET_ROOT!}/${fileName}`,
      }),
    );

    if (response["$metadata"].httpStatusCode != 204) {
      return { ok: false, error: "Failed to delete image" };
    }
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: "Failed to delete image" };
  }
}
