import mongoose from "mongoose";

const ProductImageEmbeddingSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    productCode: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    imageId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    storageType: {
      type: String,
      enum: ["local", "gridfs"],
      required: true,
      default: "local",
    },
    storageKey: {
      type: String,
      required: true,
      trim: true,
    },
    imagePosition: {
      type: String,
      default: null,
      trim: true,
    },
    embedding: {
      type: [Number],
      default: undefined,
    },
    embeddingModel: {
      type: String,
      required: true,
      trim: true,
    },
    dimensions: {
      type: Number,
      required: true,
    },
    checksum: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    subcategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "indexed", "failed"],
      default: "pending",
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastError: {
      type: String,
      default: null,
    },
    indexedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "product_image_embeddings",
  }
);

ProductImageEmbeddingSchema.index({ productId: 1, active: 1 });
ProductImageEmbeddingSchema.index({ status: 1, active: 1 });
ProductImageEmbeddingSchema.index({ categoryId: 1, active: 1, status: 1 });

export const ProductImageEmbedding =
  mongoose.models.ProductImageEmbedding ||
  mongoose.model("ProductImageEmbedding", ProductImageEmbeddingSchema);
