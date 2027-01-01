import mongoose from "mongoose";

const ProductImageSchema = new mongoose.Schema(
  {
    imageId: {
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
    url: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      default: "image/png",
      trim: true,
    },
    imagePosition: {
      type: String,
      default: null,
      trim: true,
    },
    alt: {
      type: String,
      default: "",
      trim: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const ProductSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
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
    categoryName: {
      type: String,
      required: true,
      trim: true,
    },
    subcategoryName: {
      type: String,
      default: "",
      trim: true,
    },
    capacity: {
      type: String,
      default: "",
      trim: true,
    },
    material: {
      type: String,
      default: "Glass",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    images: {
      type: [ProductImageSchema],
      default: [],
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "products",
  }
);

ProductSchema.index({ "images.imageId": 1 });
ProductSchema.index({ categoryId: 1, active: 1 });
ProductSchema.index({ subcategoryId: 1, active: 1 });

export const Product =
  mongoose.models.Product || mongoose.model("Product", ProductSchema);
