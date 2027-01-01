"use client";

import Link from "next/link";
import { ScanSearch } from "lucide-react";
import { getPrimaryImageId } from "@/lib/image-search/ids";

export function FindSimilarButton({ product, imageId, className = "", variant = "icon" }) {
  const resolvedImageId = imageId || getPrimaryImageId(product);
  if (!resolvedImageId) return null;

  const href = `/products/similar?imageId=${encodeURIComponent(resolvedImageId)}`;
  const label = `Find visually similar products to ${product?.name || "this product"}`;

  if (variant === "pill") {
    return (
      <Link
        href={href}
        className={`btn btn-outline find-similar-pill ${className}`.trim()}
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <ScanSearch size={16} aria-hidden="true" />
        <span>Find similar</span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={`find-similar-btn ${className}`.trim()}
      aria-label={label}
      title="Find visually similar"
      onClick={(e) => e.stopPropagation()}
    >
      <ScanSearch size={16} aria-hidden="true" />
    </Link>
  );
}
