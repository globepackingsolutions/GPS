"use client";

import { ArrowRight, RefreshCw, X } from "lucide-react";
import { FindSimilarButton } from "@/components/products/FindSimilarButton";
import { addToQuote, useQuote } from "@/lib/quote";

function ResultQuoteButton({ product }) {
  const added = useQuote().some((item) => item.id === product.id);
  return (
    <button
      className="add-quote"
      disabled={added}
      onClick={() => addToQuote(product)}
    >
      {added ? "Added to quote" : "Add to quote"}
    </button>
  );
}

export function UploadedSearchPanel({
  previewUrl,
  fileName,
  loading,
  error,
  results,
  onRetry,
  onClear,
  onOpenProduct,
}) {
  return (
    <section
      className="upload-search-panel"
      aria-label="Visual search results from uploaded image"
    >
      <div className="upload-search-header">
        <div className="upload-search-query">
          {previewUrl && (
            <img
              src={previewUrl}
              alt={fileName || "Uploaded bottle photo"}
              className="upload-search-thumb"
            />
          )}
          <div>
            <p className="eyebrow">VISUAL PHOTO MATCH</p>
            <h3>
              {loading
                ? "Finding visually similar bottles..."
                : error
                  ? "Could not match this photo"
                  : `${results.length} similar ${results.length === 1 ? "product" : "products"}`}
            </h3>
            {fileName && <p className="upload-search-filename">{fileName}</p>}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-outline upload-search-clear"
          onClick={onClear}
          aria-label="Clear photo search"
        >
          <X size={16} aria-hidden="true" />
          <span>Clear</span>
        </button>
      </div>

      {loading && (
        <div className="product-grid" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div className="product-card similar-skeleton-card" key={idx}>
              <div className="similar-skeleton similar-skeleton-img" />
              <div className="product-info">
                <div className="similar-skeleton similar-skeleton-line short" />
                <div className="similar-skeleton similar-skeleton-line" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="empty similar-state-box" role="alert">
          <p>{error}</p>
          <div className="similar-state-actions">
            {onRetry && (
              <button
                type="button"
                className="btn btn-green"
                onClick={onRetry}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Try again
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={onClear}>
              Close
            </button>
          </div>
        </div>
      )}

      {!loading && !error && results.length === 0 && (
        <div className="empty similar-state-box">
          <h3>No matching glass bottles found</h3>
          <p>Try a clearer photo with the bottle centered against a simple background.</p>
        </div>
      )}

      {!loading && !error && results.length > 0 && (
        <div className="product-grid">
          {results.map((product) => (
            <article className="product-card" key={product.id}>
              <div className="product-image-wrap">
                <button
                  className="product-image-button"
                  onClick={() => onOpenProduct(product)}
                  aria-label={`View ${product.name}`}
                >
                  <div
                    role="img"
                    aria-label={`Illustrative image of ${product.name}`}
                    className="product-image"
                    style={{
                      backgroundImage: `url(${product.image})`,
                      backgroundPosition: product.imagePosition,
                    }}
                  />
                </button>
                <FindSimilarButton product={product} imageId={product.imageId} />
              </div>
              <div className="product-info">
                <span className="product-category">{product.category}</span>
                <h3>{product.name}</h3>
                <div className="product-card-bottom">
                  <span>
                    {product.capacity}
                    {typeof product.similarityScore === "number" && (
                      <> · {Math.round(product.similarityScore * 100)}% match</>
                    )}
                  </span>
                  <button
                    onClick={() => onOpenProduct(product)}
                    aria-label={`Explore ${product.name}`}
                  >
                    Explore <ArrowRight size={15} />
                  </button>
                </div>
                <div className="product-card-actions">
                  <ResultQuoteButton product={product} />
                  <FindSimilarButton
                    product={product}
                    imageId={product.imageId}
                    variant="pill"
                    className="card-similar-pill"
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
