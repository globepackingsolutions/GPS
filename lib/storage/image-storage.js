import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import sharp from "sharp";
import { connectToDatabase } from "../mongodb.js";

const { GridFSBucket, ObjectId } = mongoose.mongo;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const GRIDFS_BUCKET_NAME = "productImages";

const PUBLIC_ROOT = path.resolve(process.cwd(), "public");

const MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export function computeBufferChecksum(buffer, extra = "") {
  const hash = crypto.createHash("sha256");
  hash.update(buffer);
  if (extra) {
    hash.update(`|${extra}`);
  }
  return hash.digest("hex");
}

export function inferMimeTypeFromKey(storageKey) {
  const ext = path.extname(storageKey || "").toLowerCase();
  return MIME_BY_EXT[ext] || "image/png";
}

export function validateImageUpload({ buffer, mimeType }) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error("Uploaded image file is empty.");
    err.statusCode = 400;
    throw err;
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    const err = new Error("Image exceeds the 10 MB maximum file size.");
    err.statusCode = 413;
    throw err;
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    const err = new Error(
      `Unsupported image MIME type "${mimeType}". Allowed: PNG, JPEG, WebP.`
    );
    err.statusCode = 400;
    throw err;
  }
}

export function resolveSafePublicPath(relativeKey) {
  if (typeof relativeKey !== "string" || !relativeKey.trim()) {
    throw new Error("Invalid local image storage key.");
  }

  // Reject remote URLs or query strings to prevent SSRF / path confusion
  if (/^[a-z]+:\/\//i.test(relativeKey) || relativeKey.includes("?")) {
    throw new Error("Remote URLs are not permitted in local image storage.");
  }

  const normalized = relativeKey.replace(/^[/\\]+/, "");
  const resolved = path.resolve(PUBLIC_ROOT, normalized);

  if (
    resolved !== PUBLIC_ROOT &&
    !resolved.startsWith(`${PUBLIC_ROOT}${path.sep}`)
  ) {
    throw new Error("Path traversal detected in local image storage key.");
  }

  return resolved;
}

export function parseSpritePosition(imagePosition) {
  if (typeof imagePosition !== "string" || !imagePosition.trim()) {
    return null;
  }
  const parts = imagePosition.trim().split(/\s+/);
  if (parts.length !== 2) return null;

  const parsePercent = (token) => {
    const match = token.match(/^(\d+(?:\.\d+)?)%$/);
    return match ? Number(match[1]) : null;
  };

  const x = parsePercent(parts[0]);
  const y = parsePercent(parts[1]);
  if (x === null || y === null) return null;

  // Existing catalogue uses a 3x3 sprite sheet with positions 0%, 50%, 100%
  const col = Math.min(2, Math.max(0, Math.round(x / 50)));
  const row = Math.min(2, Math.max(0, Math.round(y / 50)));
  return { row, col, gridSize: 3 };
}

export async function getGridFSBucket() {
  await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("MongoDB database connection is not initialized.");
  }
  return new GridFSBucket(db, { bucketName: GRIDFS_BUCKET_NAME });
}

export async function saveImageToGridFS({
  buffer,
  filename,
  mimeType,
  metadata = {},
}) {
  validateImageUpload({ buffer, mimeType });

  const bucket = await getGridFSBucket();
  const safeName = path.basename(filename || "product-image.png").replace(/[^a-zA-Z0-9._-]/g, "_");

  const fileId = await new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(safeName, {
      contentType: mimeType,
      metadata: {
        ...metadata,
        checksum: computeBufferChecksum(buffer),
      },
    });

    uploadStream.on("error", reject);
    uploadStream.on("finish", () => resolve(uploadStream.id));
    uploadStream.end(buffer);
  });

  const storageKey = fileId.toString();
  return {
    storageType: "gridfs",
    storageKey,
    url: `/api/images/${storageKey}`,
    mimeType,
    size: buffer.length,
    checksum: computeBufferChecksum(buffer),
  };
}

export async function readImageFromGridFS(fileId) {
  if (!ObjectId.isValid(fileId)) {
    const err = new Error("Invalid image identifier.");
    err.statusCode = 400;
    throw err;
  }

  const bucket = await getGridFSBucket();
  const objectId = new ObjectId(fileId);
  const files = await bucket.find({ _id: objectId }).limit(1).toArray();

  if (!files.length) {
    const err = new Error("Image not found in storage.");
    err.statusCode = 404;
    throw err;
  }

  const fileDoc = files[0];
  const chunks = [];
  await new Promise((resolve, reject) => {
    const stream = bucket.openDownloadStream(objectId);
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });

  return {
    buffer: Buffer.concat(chunks),
    mimeType: fileDoc.contentType || "application/octet-stream",
    filename: fileDoc.filename || "image",
    length: fileDoc.length,
  };
}

export async function readProductImageBytes({
  storageType,
  storageKey,
  imagePosition = null,
}) {
  let rawBuffer;
  let mimeType;

  if (storageType === "gridfs") {
    const result = await readImageFromGridFS(storageKey);
    rawBuffer = result.buffer;
    mimeType = result.mimeType;
  } else if (storageType === "local") {
    const safePath = resolveSafePublicPath(storageKey);
    rawBuffer = await fs.readFile(safePath);
    mimeType = inferMimeTypeFromKey(safePath);
  } else {
    throw new Error(`Unsupported storageType "${storageType}".`);
  }

  validateImageUpload({ buffer: rawBuffer, mimeType });

  const sprite = parseSpritePosition(imagePosition);
  if (sprite) {
    const meta = await sharp(rawBuffer).metadata();
    if (!meta.width || !meta.height) {
      throw new Error("Unable to read image dimensions for sprite cropping.");
    }
    const cellWidth = Math.floor(meta.width / sprite.gridSize);
    const cellHeight = Math.floor(meta.height / sprite.gridSize);
    const left = sprite.col * cellWidth;
    const top = sprite.row * cellHeight;

    const croppedBuffer = await sharp(rawBuffer)
      .extract({ left, top, width: cellWidth, height: cellHeight })
      .resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();

    return {
      buffer: croppedBuffer,
      mimeType: "image/png",
      checksum: computeBufferChecksum(croppedBuffer, `${storageKey}:${sprite.row}:${sprite.col}`),
    };
  }

  // Normalize large images while preserving aspect ratio & visual fidelity
  const normalizedBuffer = await sharp(rawBuffer)
    .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
    .toBuffer();

  return {
    buffer: normalizedBuffer,
    mimeType,
    checksum: computeBufferChecksum(normalizedBuffer, storageKey),
  };
}
