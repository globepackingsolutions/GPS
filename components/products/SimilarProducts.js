"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, RefreshCw, ScanSearch } from "lucide-react";
import { ProductImage, ProductModal } from "@/components/site/catalogue";
import { FindSimilarButton } from "@/components/products/FindSimilarButton";
import { addToQuote, useQuote } from "@/lib/quote";

function SimilarQuoteButton({ product }) {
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

function SimilarSkeletonGrid() {
  return (
    <div className="product-grid featured-grid" aria-busy="true" aria-label="Loading similar products">
      {Array.from({ length: 8 }).map((_, idx) => (
        <div className="product-card similar-skeleton-card" key={idx}>
          <div className="similar-skeleton similar-skeleton-img" />
          <div className="product-info">
            <div className="similar-skeleton similar-skeleton-line short" />
            <div className="similar-skeleton similar-skeleton-line" />
            <div className="similar-skeleton similar-skeleton-line medium" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SimilarProducts({ imageId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterSameCategory, setFilterSameCategory] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const abortRef = useRef(null);
  const inFlightKeyRef = useRef("");

  const fetchSimilar = useCallback(
    async ({ targetImageId, categoryId = null, force = false }) => {
      if (!targetImageId) {
        setLoading(false);
        setData(null);
        setError({
          message: "No product image was selected for visual similarity search.",
          code: "MISSING_IMAGE_ID",
        });
        return;
      }

      const requestKey = `${targetImageId}|${categoryId || "all"}`;
      if (!force && inFlightKeyRef.current === requestKey) {
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }

      const controller = new AbortController();
      abortRef.current = controller;
      inFlightKeyRef.current = requestKey;
      setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/image-search/similar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageId: targetImageId,
            categoryId: categoryId || undefined,
            limit: 20,
          }),
          signal: controller.signal,
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw {
            message:
              payload?.error ||
              "We could not load visually similar products right now.",
            code: payload?.code || `HTTP_${res.status}`,
            status: res.status,
          };
        }

        setData(payload);
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError({
          message:
            err?.message ||
            "We could not load visually similar products right now.",
          code: err?.code || "FETCH_ERROR",
        });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          inFlightKeyRef.current = "";
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    setFilterSameCategory(false);
    fetchSimilar({ targetImageId: imageId, categoryId: null, force: true });

    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [imageId, fetchSimilar]);

  const handleScopeChange = (sameCategoryOnly) => {
    const sourceCategoryId = data?.source?.categoryId || null;
    if (sameCategoryOnly && !sourceCategoryId) return;
    setFilterSameCategory(sameCategoryOnly);
    fetchSimilar({
      targetImageId: imageId,
      categoryId: sameCategoryOnly ? sourceCategoryId : null,
      force: true,
    });
  };

  const handleRetry = () => {
    const categoryId = filterSameCategory ? data?.source?.categoryId || null : null;
    fetchSimilar({ targetImageId: imageId, categoryId, force: true });
  };

  const source = data?.source || null;
  const results = data?.results || [];

  return (
    <section className="section similar-section">
      <div className="wrap">
        <div className="similar-top-bar">
          <Link href="/products" className="text-link similar-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>BACK TO CATALOGUE</span>
          </Link>
        </div>

        {source && (
          <div className="similar-source-card">
            <div className="similar-source-media">
              <ProductImage product={source} />
            </div>
            <div className="similar-source-copy">
              <p className="eyebrow">
                <ScanSearch size={13} aria-hidden="true" /> SELECTED REFERENCE
              </p>
              <h2>{source.name}</h2>
              <div className="similar-source-meta">
                <span>{source.category}</span>
                {source.capacity && <span>{source.capacity}</span>}
                {source.material && <span>{source.material}</span>}
              </div>
              <p>
                Showing visually similar glass formats ranked by bottle shape,
                silhouette, neck and shoulder proportions, closure design, and
                finish.
              </p>
              <div className="similar-scope-controls" role="group" aria-label="Similarity search scope">
                <button
                  type="button"
                  className={!filterSameCategory ? "btn btn-green" : "btn btn-outline"}
                  onClick={() => handleScopeChange(false)}
                  disabled={loading}
                >
                  All catalogue
                </button>
                {source.categoryId && (
                  <button
                    type="button"
                    className={filterSameCategory ? "btn btn-green" : "btn btn-outline"}
                    onClick={() => handleScopeChange(true)}
                    disabled={loading}
                  >
                    Same category only
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="section-heading similar-heading">
          <div>
            <p className="eyebrow">VISUAL MATCH</p>
            <h2>
              Similar <em>Products</em>
            </h2>
          </div>
          {!loading && !error && (
            <span className="count-pill">
              {results.length} {results.length === 1 ? "match" : "matches"}
            </span>
          )}
        </div>

        {loading && <SimilarSkeletonGrid />}

        {!loading && error && (
          <div className="empty similar-state-box" role="alert">
            <h3>Visual similarity search unavailable</h3>
            <p>{error.message}</p>
            <div className="similar-state-actions">
              {imageId && (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="btn btn-green"
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Try again
                </button>
              )}
              <Link href="/products" className="btn btn-outline">
                Browse catalogue
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && results.length === 0 && (
          <div className="empty similar-state-box">
            <h3>No similar products found</h3>
            <p>
              {filterSameCategory
                ? "Try searching across the complete catalogue to find more matching glass shapes."
                : "No indexed visual matches were found for this bottle yet."}
            </p>
            <div className="similar-state-actions">
              {filterSameCategory ? (
                <button
                  type="button"
                  onClick={() => handleScopeChange(false)}
                  className="btn btn-green"
                >
                  Search all categories
                </button>
              ) : (
                <Link href="/products" className="btn btn-green">
                  Back to catalogue
                </Link>
              )}
            </div>
          </div>
        )}

        {!loading && !error && results.length > 0 && (
          <div className="product-grid featured-grid">
            {results.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image-wrap">
                  <button
                    className="product-image-button"
                    onClick={() => setSelectedProduct(product)}
                    aria-label={`View ${product.name}`}
                  >
                    <ProductImage product={product} />
                  </button>
                  <FindSimilarButton
                    product={product}
                    imageId={product.imageId}
                  />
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
                      onClick={() => setSelectedProduct(product)}
                      aria-label={`Explore ${product.name}`}
                    >
                      Explore <ArrowRight size={15} />
                    </button>
                  </div>
                  <SimilarQuoteButton product={product} />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </section>
  );
}
