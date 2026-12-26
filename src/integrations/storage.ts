import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function matchesImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export interface StoredFileResult {
  url: string;
  storageKey: string;
  provider: "local" | "cloudinary" | "s3";
  mimeType: string;
  sizeBytes: number;
}

export async function validateAndStoreImage(file: File): Promise<StoredFileResult> {
  const env = getEnv();
  const ext = ALLOWED_MIME_TYPES[file.type];
  if (!ext) {
    throw new AppError(
      "Only JPEG, PNG, and WebP images are permitted.",
      400,
      "INVALID_FILE_TYPE"
    );
  }

  const maxBytes = env.MAX_UPLOAD_SIZE_MB * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    throw new AppError(
      `Image must be smaller than ${env.MAX_UPLOAD_SIZE_MB} MB.`,
      400,
      "INVALID_FILE_SIZE"
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesImageMagicBytes(buffer, file.type)) {
    throw new AppError(
      "Uploaded file contents do not match a valid image format.",
      400,
      "INVALID_IMAGE_CONTENT"
    );
  }

  const keyName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;

  if (
    env.STORAGE_PROVIDER === "cloudinary" &&
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET
  ) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = "chirala-accessories/products";
    const toSign = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");

    const form = new FormData();
    form.append("file", new Blob([buffer], { type: file.type }), keyName);
    form.append("api_key", env.CLOUDINARY_API_KEY);
    form.append("timestamp", timestamp);
    form.append("folder", folder);
    form.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body: form }
    );
    if (!res.ok) {
      throw new AppError("Cloudinary upload failed.", 502, "STORAGE_UPLOAD_FAILED");
    }
    const data = (await res.json()) as { secure_url: string; public_id: string };
    return {
      url: data.secure_url,
      storageKey: data.public_id,
      provider: "cloudinary",
      mimeType: file.type,
      sizeBytes: file.size,
    };
  }

  // Local disk storage fallback (safe basename, prevents path traversal)
  const uploadDir = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);
  await fs.mkdir(uploadDir, { recursive: true });
  const targetPath = path.resolve(uploadDir, path.basename(keyName));
  if (!targetPath.startsWith(uploadDir)) {
    throw new AppError("Invalid storage destination.", 400, "INVALID_PATH");
  }
  await fs.writeFile(targetPath, buffer);

  return {
    url: `/uploads/${path.basename(keyName)}`,
    storageKey: path.basename(keyName),
    provider: "local",
    mimeType: file.type,
    sizeBytes: file.size,
  };
}
