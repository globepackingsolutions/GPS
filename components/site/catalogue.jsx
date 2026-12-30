"use strict";
"use client";
import { useMemo, useRef, useState } from "react";
import { ArrowDownUp, ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { addToQuote, useQuote } from "@/lib/quote";
import { categories, products } from "@/lib/products";
export function ProductImage({ product }) {
  return <div role="img" aria-label={`Illustrative image of ${product.name}`} className="product-image" style={{ backgroundImage: `url(${product.image})`, backgroundPosition: product.imagePosition }} />;
}
function AddButton({ product }) {
  const added = useQuote().some((i) => i.id === product.id);
  return <button className="add-quote" disabled={added} onClick={() => addToQuote(product)}>{added ? "Added to quote" : "Add to quote"}</button>;
}
export function ProductCard({ product, onOpen }) {
  return <article className="product-card"><button className="product-image-button" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}><ProductImage product={product} /></button><div className="product-info"><span className="product-category">{product.category}</span><h3>{product.name}</h3><div className="product-card-bottom"><span>{product.capacity}</span><button onClick={() => onOpen(product)} aria-label={`Explore ${product.name}`}>Explore more <ArrowRight size={15} /></button></div><AddButton product={product} /></div></article>;
}
export function ProductModal({ product, onClose }) {
  const ref = useRef(null);
  if (!product) return null;
  return <div className="modal-backdrop" onClick={onClose}><dialog open ref={ref} className="product-modal" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => {
    if (e.key === "Escape") onClose();
  }}><button className="modal-close" onClick={onClose} aria-label="Close product details"><X size={20} /></button><ProductImage product={product} /><div className="modal-copy"><p className="eyebrow">{product.category}</p><h2 id="modal-title">{product.name}</h2><p>{product.description}</p><dl><div><dt>Capacity</dt><dd>{product.capacity}</dd></div><div><dt>Material</dt><dd>Glass</dd></div><div><dt>Reference</dt><dd>{product.id.toUpperCase()}</dd></div></dl><p className="disclaimer">Illustrative catalogue item. Specifications and availability are subject to confirmation.</p><a href={`/?product=${encodeURIComponent(product.name)}#inquiry`} className="btn btn-green">Request a quote <ArrowRight size={16} /></a></div></dialog></div>;
}
export function Catalogue({ initialCategory = "" }) {
  const [category, setCategory] = useState(categories.includes(initialCategory) ? initialCategory : "");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState("");
  const [view, setView] = useState("grid");
  const [selected, setSelected] = useState(null);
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
  };
  return <><div className="catalogue-layout wrap"><aside className="category-sidebar"><div className="category-heading"><div><span className="eyebrow">FIND YOUR FIT</span><h2>Categories</h2></div><span>{categories.length}</span></div><button className={!category ? "active" : ""} onClick={() => choose("")}>All products <span>300</span></button>{categories.map((c) => <button key={c} className={category === c ? "active" : ""} onClick={() => choose(c)}>{c}<span>10</span></button>)}</aside><main className="catalogue-main"><div className="catalogue-intro"><div><p className="eyebrow">THE GLOBE COLLECTION</p><h2>{category || "Explore all products"}</h2><p>Discover glass packaging for every idea, product and possibility.</p></div><span className="count-pill">{filtered.length} products</span></div><div className="catalogue-tools"><label className="search-box"><Search size={18} /><span className="sr-only">Search products</span><input placeholder="Search products..." value={search} onChange={(e) => {
    setSearch(e.target.value);
    setPage(1);
  }} /></label><label className="sort-box"><ArrowDownUp size={16} /><span className="sr-only">Sort products</span><select value={sort} onChange={(e) => {
    setSort(e.target.value);
    setPage(1);
  }}><option value="featured">Sort: Featured</option><option value="az">Name: A to Z</option><option value="za">Name: Z to A</option></select></label><label className="mobile-category"><span className="sr-only">Select category</span><select value={category} onChange={(e) => choose(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label><label className="sort-box"><span className="sr-only">Filter by size</span><select value={size} onChange={(e) => {
    setSize(e.target.value);
    setPage(1);
  }}><option value="">All sizes</option>{[...new Set(products.map((p) => p.capacity))].map((s) => <option key={s}>{s}</option>)}</select></label><button className="reset" onClick={() => setView(view === "grid" ? "list" : "grid")}>{view === "grid" ? "List view" : "Grid view"}</button><button className="reset" onClick={reset}>Clear filters</button></div><p className="catalogue-note">A sample catalogue for inspiration. Product details and availability are subject to confirmation.</p>{visible.length ? <div className={`product-grid ${view}`}>{visible.map((p) => <ProductCard key={p.id} product={p} onOpen={setSelected} />)}</div> : <div className="empty"><h3>No products found</h3><p>Try another search or clear your filters.</p><button onClick={reset} className="btn btn-green">Clear filters</button></div>}<div className="pagination" aria-label="Pagination"><button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} aria-label="Previous page"><ChevronLeft size={18} /></button><span>Page {page} of {pages}</span><button onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page === pages} aria-label="Next page"><ChevronRight size={18} /></button></div></main></div><ProductModal product={selected} onClose={() => setSelected(null)} /></>;
}
