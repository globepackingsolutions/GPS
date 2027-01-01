import mongoose from "mongoose";
import { connectToDatabase, getMongoConfig } from "../mongodb.js";
import { Product } from "../../models/Product.js";
import { ProductImageEmbedding } from "../../models/ProductImageEmbedding.js";
import { isValidImageId } from "./ids.js";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function computeCosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function runLocalCosineSearch({
  sourceEmbedding,
  sourceProductDoc,
  filter,
  safeLimit,
}) {
  const queryFilter = { ...filter };
  if (sourceProductDoc && sourceProductDoc._id) {
    queryFilter.productId = { $ne: sourceProductDoc._id };
  }

  const candidates = await ProductImageEmbedding.find(queryFilter)
    .select("productId productCode imageId imageUrl imagePosition categoryId embedding")
    .lean();

  const bestByProductId = new Map();
  const queryVector = sourceEmbedding.embedding;

  for (const doc of candidates) {
    const score = computeCosineSimilarity(queryVector, doc.embedding);
    const key = doc.productId.toString();
    const current = bestByProductId.get(key);
    if (!current || score > current.score) {
      bestByProductId.set(key, {
        productId: doc.productId,
        score,
        matchedImageId: doc.imageId,
        matchedImageUrl: doc.imageUrl,
        matchedImagePosition: doc.imagePosition || null,
      });
    }
  }

  const ranked = Array.from(bestByProductId.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, safeLimit);

  if (ranked.length === 0) return [];

  const productDocs = await Product.find({
    _id: { $in: ranked.map((r) => r.productId) },
    active: true,
  })
    .select("code name categoryName subcategoryName categoryId capacity material description")
    .lean();

  const productMap = new Map(productDocs.map((p) => [p._id.toString(), p]));
  const results = [];

  for (const item of ranked) {
    const product = productMap.get(item.productId.toString());
    if (!product) continue;
    results.push({
      id: product.code,
      productId: product._id.toString(),
      name: product.name,
      category: product.categoryName,
      categoryId: product.categoryId?.toString() || null,
      subcategory: product.subcategoryName || "",
      capacity: product.capacity,
      material: product.material,
      description: product.description,
      image: item.matchedImageUrl,
      imagePosition: item.matchedImagePosition,
      imageId: item.matchedImageId,
      similarityScore: Math.round(item.score * 10000) / 10000,
    });
  }

  return results;
}

export async function findSimilarProductsByVector({
  queryVector,
  excludeProductId = null,
  categoryId = null,
  limit = DEFAULT_LIMIT,
  model = null,
  dimensions = null,
}) {
  if (!Array.isArray(queryVector) || queryVector.length === 0) {
    const err = new Error("A valid embedding vector is required.");
    err.statusCode = 400;
    throw err;
  }

  const safeLimit = Math.min(
    MAX_LIMIT,
    Math.max(1, Number.isFinite(Number(limit)) ? Math.floor(Number(limit)) : DEFAULT_LIMIT)
  );

  if (categoryId && !mongoose.Types.ObjectId.isValid(categoryId)) {
    const err = new Error("Invalid categoryId filter.");
    err.statusCode = 400;
    throw err;
  }

  await connectToDatabase();
  const { vectorIndexName } = getMongoConfig();

  const filter = {
    active: true,
    status: "indexed",
  };
  if (categoryId) {
    filter.categoryId = new mongoose.Types.ObjectId(categoryId);
  }

  const excludeObjectId = excludeProductId
    ? new mongoose.Types.ObjectId(excludeProductId)
    : null;

  // Oversample candidates so deduplicating multiple images per product
  // and excluding the source product still yields enough unique matches.
  const oversampleLimit = Math.max(safeLimit * 6, 80);
  const numCandidates = Math.max(oversampleLimit * 3, 250);

  let rawMatches;
  let searchEngine = "atlas-vector-search";
  try {
    const pipeline = [
      {
        $vectorSearch: {
          index: vectorIndexName,
          path: "embedding",
          queryVector,
          numCandidates,
          limit: oversampleLimit,
          filter,
        },
      },
    ];

    if (excludeObjectId) {
      pipeline.push({
        $match: {
          productId: { $ne: excludeObjectId },
        },
      });
    }

    pipeline.push(
      {
        $project: {
          _id: 0,
          productId: 1,
          productCode: 1,
          imageId: 1,
          imageUrl: 1,
          imagePosition: 1,
          categoryId: 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
      { $sort: { score: -1 } },
      {
        $group: {
          _id: "$productId",
          bestScore: { $first: "$score" },
          matchedImageId: { $first: "$imageId" },
          matchedImageUrl: { $first: "$imageUrl" },
          matchedImagePosition: { $first: "$imagePosition" },
        },
      },
      { $sort: { bestScore: -1 } },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      { $match: { "product.active": true } },
      { $limit: safeLimit },
      {
        $project: {
          _id: 0,
          id: "$product.code",
          productId: { $toString: "$product._id" },
          name: "$product.name",
          category: "$product.categoryName",
          categoryId: { $toString: "$product.categoryId" },
          subcategory: "$product.subcategoryName",
          capacity: "$product.capacity",
          material: "$product.material",
          description: "$product.description",
          image: "$matchedImageUrl",
          imagePosition: "$matchedImagePosition",
          imageId: "$matchedImageId",
          similarityScore: { $round: ["$bestScore", 4] },
        },
      }
    );

    rawMatches = await ProductImageEmbedding.aggregate(pipeline);
  } catch (err) {
    const message = String(err?.message || "");
    const isVectorSearchUnsupported =
      message.includes("$vectorSearch") ||
      message.includes("SearchNotEnabled") ||
      message.includes("index") ||
      err?.codeName === "CommandNotFound" ||
      err?.code === 6047401 ||
      err?.code === 31082;

    if (!isVectorSearchUnsupported) {
      throw err;
    }

    // Local MongoDB Community fallback: exact cosine similarity in Node.js
    // Fast (<5ms) for catalogues of ~1,000 products.
    console.warn(
      `[image-search] Atlas $vectorSearch unavailable (${vectorIndexName}); using exact cosine similarity fallback.`
    );
    searchEngine = "local-cosine-fallback";
    rawMatches = await runLocalCosineSearch({
      sourceEmbedding: { embedding: queryVector },
      sourceProductDoc: { _id: excludeObjectId },
      filter,
      safeLimit,
    });
  }

  return {
    results: rawMatches,
    meta: {
      count: rawMatches.length,
      limit: safeLimit,
      filteredCategoryId: categoryId || null,
      model,
      dimensions: dimensions || queryVector.length,
      searchEngine,
    },
  };
}

/**
 * Finds visually similar products using a precomputed image embedding
 * and MongoDB Atlas Vector Search ($vectorSearch).
 * Never calls the AI embedding model during user-facing search requests.
 */
export async function findSimilarProductsByImageId({
  imageId,
  categoryId = null,
  limit = DEFAULT_LIMIT,
}) {
  if (!isValidImageId(imageId)) {
    const err = new Error("A valid imageId is required.");
    err.statusCode = 400;
    throw err;
  }

  await connectToDatabase();

  const normalizedImageId = imageId.trim();
  const sourceEmbedding = await ProductImageEmbedding.findOne({
    imageId: normalizedImageId,
    active: true,
    status: "indexed",
  })
    .populate({
      path: "productId",
      model: Product,
      select: "code name categoryName subcategoryName capacity material description images active categoryId subcategoryId",
    })
    .lean();

  if (!sourceEmbedding || !Array.isArray(sourceEmbedding.embedding) || sourceEmbedding.embedding.length === 0) {
    const err = new Error(
      "Visual embedding for the selected product image is not available yet."
    );
    err.statusCode = 404;
    err.code = "EMBEDDING_NOT_FOUND";
    throw err;
  }

  const sourceProductDoc = sourceEmbedding.productId;
  if (!sourceProductDoc || sourceProductDoc.active === false) {
    const err = new Error("The selected product is no longer active.");
    err.statusCode = 404;
    err.code = "PRODUCT_INACTIVE";
    throw err;
  }

  const searchResult = await findSimilarProductsByVector({
    queryVector: sourceEmbedding.embedding,
    excludeProductId: sourceProductDoc._id,
    categoryId,
    limit,
    model: sourceEmbedding.embeddingModel,
    dimensions: sourceEmbedding.dimensions,
  });

  return {
    source: {
      id: sourceProductDoc.code,
      productId: sourceProductDoc._id.toString(),
      name: sourceProductDoc.name,
      category: sourceProductDoc.categoryName,
      categoryId: sourceProductDoc.categoryId?.toString() || null,
      capacity: sourceProductDoc.capacity,
      material: sourceProductDoc.material,
      description: sourceProductDoc.description,
      image: sourceEmbedding.imageUrl,
      imagePosition: sourceEmbedding.imagePosition || null,
      imageId: sourceEmbedding.imageId,
    },
    results: searchResult.results,
    meta: searchResult.meta,
  };
}
