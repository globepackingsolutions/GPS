"use strict";
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownUp, ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { addToQuote, useQuote } from "@/lib/quote";
import { categories, products } from "@/lib/products";
import { FindSimilarButton } from "@/components/products/FindSimilarButton";
import { CameraSearchButton } from "@/components/products/CameraSearchButton";
import { UploadedSearchPanel } from "@/components/products/UploadedSearchPanel";
export function ProductImage({ product }) {
  return <div role="img" aria-label={`Illustrative image of ${product.name}`} className="product-image" style={{ backgroundImage: `url(${product.image})`, backgroundPosition: product.imagePosition }} />;
}
function AddButton({ product }) {
  const added = useQuote().some((i) => i.id === product.id);
  return <button className="add-quote" disabled={added} onClick={() => addToQuote(product)}>{added ? "Added to quote" : "Add to quote"}</button>;
}
export function ProductCard({ product, onOpen }) {
  return <article className="product-card"><div className="product-image-wrap"><button className="product-image-button" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}><ProductImage product={product} /></button><FindSimilarButton product={product} imageId={product.imageId} /></div><div className="product-info"><span className="product-category">{product.category}</span><h3>{product.name}</h3><div className="product-card-bottom"><span>{product.capacity}</span><button onClick={() => onOpen(product)} aria-label={`Explore ${product.name}`}>Explore more <ArrowRight size={15} /></button></div><div className="product-card-actions"><AddButton product={product} /><FindSimilarButton product={product} imageId={product.imageId} variant="pill" className="card-similar-pill" /></div></div></article>;
}
export function ProductModal({ product, onClose }) {
  const ref = useRef(null);
  if (!product) return null;
  return <div className="modal-backdrop" onClick={onClose}><dialog open ref={ref} className="product-modal" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => {
    if (e.key === "Escape") onClose();
  }}><button className="modal-close" onClick={onClose} aria-label="Close product details"><X size={20} /></button><ProductImage product={product} /><div className="modal-copy"><p className="eyebrow">{product.category}</p><h2 id="modal-title">{product.name}</h2><p>{product.description}</p><dl><div><dt>Capacity</dt><dd>{product.capacity}</dd></div><div><dt>Material</dt><dd>Glass</dd></div><div><dt>Reference</dt><dd>{product.id.toUpperCase()}</dd></div></dl><p className="disclaimer">Illustrative catalogue item. Specifications and availability are subject to confirmation.</p><div className="modal-actions"><a href={`/?product=${encodeURIComponent(product.name)}#inquiry`} className="btn btn-green">Request a quote <ArrowRight size={16} /></a><FindSimilarButton product={product} imageId={product.imageId} variant="pill" /></div></div></dialog></div>;
}
export function Catalogue({ initialCategory = "" }) {
  const [category, setCategory] = useState(categories.includes(initialCategory) ? initialCategory : "");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState("");
  const [view, setView] = useState("grid");
  const [selected, setSelected] = useState(null);
  const [photoSearch, setPhotoSearch] = useState(null);
  const photoFileRef = useRef(null);
  const photoAbortRef = useRef(null);
  const previewUrlRef = useRef(null);

  useEffect(() => {
    return () => {
      if (photoAbortRef.current) photoAbortRef.current.abort();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const runPhotoSearch = async (file) => {
    if (photoAbortRef.current) photoAbortRef.current.abort();
    const controller = new AbortController();
    photoAbortRef.current = controller;

    photoFileRef.current = file;
    const previewUrl = URL.createObjectURL(file);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = previewUrl;
    setPhotoSearch({
      previewUrl,
      fileName: file.name || "Captured photo",
      loading: true,
      error: null,
      results: [],
    });

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("limit", "20");

      const res = await fetch("/api/image-search/upload", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || "Could not find similar products for this photo.");
      }

      setPhotoSearch((prev) =>
        prev ? { ...prev, loading: false, error: null, results: payload.results || [] } : null
      );
    } catch (err) {
      if (err?.name === "AbortError") return;
      setPhotoSearch((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              error: err?.message || "Could not find similar products for this photo.",
              results: [],
            }
          : null
      );
    } finally {
      if (photoAbortRef.current === controller) {
        photoAbortRef.current = null;
      }
    }
  };

  const handlePhotoSelected = ({ file, error }) => {
    if (error || !file) {
      setPhotoSearch((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          previewUrl: null,
          fileName: "",
          loading: false,
          error: error || "Invalid image file.",
          results: [],
        };
      });
      return;
    }
    runPhotoSearch(file);
  };

  const clearPhotoSearch = () => {
    if (photoAbortRef.current) photoAbortRef.current.abort();
    photoFileRef.current = null;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPhotoSearch(null);
  };
  const filtered = useMemo(() => {
    const data = products.filter((p) => (!category || p.category === category) && (!size || p.capacity === size) && p.name.toLowerCase().includes(search.toLowerCase().trim()));
    return sort === "az" ? [...data].sort((a, b) => a.name.localeCompare(b.name)) : sort === "za" ? [...data].sort((a, b) => b.name.localeCompare(a.name)) : data;
  }, [category, search, sort, size]);
  const pages = Math.max(1, Math.ceil(filtered.length / 9));
  const visible = filtered.slice((page - 1) * 9, page * 9);
  const choose = (c) => {
    setCategory(c);
    setPage(1);
  };
  const reset = () => {
    setCategory("");
    setSearch("");
    setSort("featured");
    setSize("");
    setPage(1);
    clearPhotoSearch();
  };
  return <><div className="catalogue-layout wrap"><aside className="category-sidebar"><div className="category-heading"><div><span className="eyebrow">FIND YOUR FIT</span><h2>Categories</h2></div><span>{categories.length}</span></div><button className={!category ? "active" : ""} onClick={() => choose("")}>All products <span>300</span></button>{categories.map((c) => <button key={c} className={category === c ? "active" : ""} onClick={() => choose(c)}>{c}<span>10</span></button>)}</aside><main className="catalogue-main"><div className="catalogue-intro"><div><p className="eyebrow">THE GLOBE COLLECTION</p><h2>{category || "Explore all products"}</h2><p>Discover glass packaging for every idea, product and possibility.</p></div><span className="count-pill">{filtered.length} products</span></div><div className="catalogue-tools"><div className="search-box"><Search size={18} /><label className="sr-only" htmlFor="catalogue-search">Search products</label><input id="catalogue-search" placeholder="Search products..." value={search} onChange={(e) => {
    setSearch(e.target.value);
    setPage(1);
  }} /><CameraSearchButton onFileSelected={handlePhotoSelected} disabled={Boolean(photoSearch?.loading)} /></div><label className="sort-box"><ArrowDownUp size={16} /><span className="sr-only">Sort products</span><select value={sort} onChange={(e) => {
    setSort(e.target.value);
    setPage(1);
  }}><option value="featured">Sort: Featured</option><option value="az">Name: A to Z</option><option value="za">Name: Z to A</option></select></label><label className="mobile-category"><span className="sr-only">Select category</span><select value={category} onChange={(e) => choose(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label><label className="sort-box"><span className="sr-only">Filter by size</span><select value={size} onChange={(e) => {
    setSize(e.target.value);
    setPage(1);
  }}><option value="">All sizes</option>{[...new Set(products.map((p) => p.capacity))].map((s) => <option key={s}>{s}</option>)}</select></label><button className="reset" onClick={() => setView(view === "grid" ? "list" : "grid")}>{view === "grid" ? "List view" : "Grid view"}</button><button className="reset" onClick={reset}>Clear filters</button></div>{photoSearch && <UploadedSearchPanel previewUrl={photoSearch.previewUrl} fileName={photoSearch.fileName} loading={photoSearch.loading} error={photoSearch.error} results={photoSearch.results} onRetry={photoFileRef.current ? () => runPhotoSearch(photoFileRef.current) : null} onClear={clearPhotoSearch} onOpenProduct={setSelected} />}<p className="catalogue-note">A sample catalogue for inspiration. Product details and availability are subject to confirmation.</p>{visible.length ? <div className={`product-grid ${view}`}>{visible.map((p) => <ProductCard key={p.id} product={p} onOpen={setSelected} />)}</div> : <div className="empty"><h3>No products found</h3><p>Try another search or clear your filters.</p><button onClick={reset} className="btn btn-green">Clear filters</button></div>}<div className="pagination" aria-label="Pagination"><button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} aria-label="Previous page"><ChevronLeft size={18} /></button><span>Page {page} of {pages}</span><button onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page === pages} aria-label="Next page"><ChevronRight size={18} /></button></div></main></div><ProductModal product={selected} onClose={() => setSelected(null)} /></>;
}
