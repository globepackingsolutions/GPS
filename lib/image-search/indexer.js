import { connectToDatabase } from "../mongodb.js";
import { Product } from "../../models/Product.js";
import { ProductImageEmbedding } from "../../models/ProductImageEmbedding.js";
import { readProductImageBytes } from "../storage/image-storage.js";
import {
  generateImageEmbedding,
  getEmbeddingConfig,
} from "../ai/image-embedding.js";

const MAX_DEFAULT_ATTEMPTS = 3;

/**
 * Generates or updates the embedding record for a single product image.
 * Automatically skips API calls when the checksum, model, and dimensions match.
 */
export async function indexProductImage({
  product,
  image,
  force = false,
}) {
  await connectToDatabase();
  const { model, dimensions } = getEmbeddingConfig();

  const imageData = await readProductImageBytes({
    storageType: image.storageType,
    storageKey: image.storageKey,
    imagePosition: image.imagePosition || null,
  });

  const existing = await ProductImageEmbedding.findOne({
    imageId: image.imageId,
  })
    .select("checksum embeddingModel dimensions status attempts")
    .lean();

  if (
    !force &&
    existing &&
    existing.status === "indexed" &&
    existing.checksum === imageData.checksum &&
    existing.embeddingModel === model &&
    existing.dimensions === dimensions
  ) {
    return { status: "skipped", imageId: image.imageId, reason: "up_to_date" };
  }

  await ProductImageEmbedding.findOneAndUpdate(
    { imageId: image.imageId },
    {
      $set: {
        productId: product._id,
        productCode: product.code,
        imageId: image.imageId,
        imageUrl: image.url,
        storageType: image.storageType,
        storageKey: image.storageKey,
        imagePosition: image.imagePosition || null,
        embeddingModel: model,
        dimensions,
        checksum: imageData.checksum,
        categoryId: product.categoryId,
        subcategoryId: product.subcategoryId || null,
        active: product.active !== false,
        status: "processing",
        lastError: null,
      },
      $inc: { attempts: 1 },
    },
    { upsert: true, returnDocument: "after" }
  );

  try {
    const result = await generateImageEmbedding({
      buffer: imageData.buffer,
      mimeType: imageData.mimeType,
    });

    await ProductImageEmbedding.findOneAndUpdate(
      { imageId: image.imageId },
      {
        $set: {
          embedding: result.vector,
          embeddingModel: result.model,
          dimensions: result.dimensions,
          checksum: imageData.checksum,
          status: "indexed",
          lastError: null,
          indexedAt: new Date(),
        },
      }
    );

    return {
      status: "indexed",
      imageId: image.imageId,
      dimensions: result.dimensions,
    };
  } catch (err) {
    const errorMessage = String(err?.message || "Unknown embedding error").slice(
      0,
      500
    );

    await ProductImageEmbedding.findOneAndUpdate(
      { imageId: image.imageId },
      {
        $set: {
          status: "failed",
          lastError: errorMessage,
        },
      }
    );

    return {
      status: "failed",
      imageId: image.imageId,
      error: errorMessage,
    };
  }
}

/**
 * Schedules background indexing for a newly uploaded product image
 * without blocking the HTTP response.
 */
export function scheduleProductImageIndexing({ product, image }) {
  setImmediate(async () => {
    try {
      const outcome = await indexProductImage({ product, image, force: false });
      console.info("[image-indexing] Background task completed:", outcome);
    } catch (err) {
      console.error("[image-indexing] Background task failed:", err?.message || err);
    }
  });
}

/**
 * Resumable batch indexer for existing catalogue products.
 */
export async function indexCatalogueBatch({
  limit = 0,
  concurrency = 2,
  delayMs = 250,
  retryFailed = false,
  force = false,
  dryRun = false,
  onProgress = null,
}) {
  await connectToDatabase();

  const products = await Product.find({
    active: true,
    "images.0": { $exists: true },
  })
    .sort({ code: 1 })
    .lean();

  const existingRecords = await ProductImageEmbedding.find({})
    .select("imageId status attempts embeddingModel dimensions")
    .lean();

  const existingMap = new Map(existingRecords.map((r) => [r.imageId, r]));
  const { model, dimensions } = getEmbeddingConfig();

  const tasks = [];
  for (const product of products) {
    for (const image of product.images || []) {
      const existing = existingMap.get(image.imageId);
      if (!force && existing) {
        if (
          existing.status === "indexed" &&
          existing.embeddingModel === model &&
          existing.dimensions === dimensions
        ) {
          continue;
        }
        if (
          !retryFailed &&
          existing.status === "failed" &&
          existing.attempts >= MAX_DEFAULT_ATTEMPTS
        ) {
          continue;
        }
      }
      tasks.push({ product, image });
    }
  }

  const workQueue = limit > 0 ? tasks.slice(0, limit) : tasks;
  const summary = {
    totalDiscovered: tasks.length,
    queued: workQueue.length,
    indexed: 0,
    skipped: 0,
    failed: 0,
  };

  if (dryRun) {
    return summary;
  }

  const safeConcurrency = Math.max(1, Math.min(8, Math.floor(concurrency)));
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < workQueue.length) {
      const currentIdx = nextIndex;
      nextIndex += 1;
      const item = workQueue[currentIdx];

      let outcome;
      try {
        outcome = await indexProductImage({
          product: item.product,
          image: item.image,
          force,
        });
      } catch (err) {
        outcome = {
          status: "failed",
          imageId: item.image.imageId,
          error: String(err?.message || err),
        };
      }

      if (outcome.status === "indexed") summary.indexed += 1;
      else if (outcome.status === "skipped") summary.skipped += 1;
      else summary.failed += 1;

      if (typeof onProgress === "function") {
        onProgress({
          completed: currentIdx + 1,
          total: workQueue.length,
          outcome,
          summary,
        });
      }

      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(safeConcurrency, workQueue.length) }, () =>
      worker()
    )
  );

  return summary;
}
