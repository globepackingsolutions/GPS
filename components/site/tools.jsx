"use client";
import { useEffect, useState } from "react";
import { ArrowUp, ClipboardList, Trash2, X } from "lucide-react";
import { setQuote, useQuote } from "@/lib/quote";

export function SiteTools() {
  const items = useQuote();
  const [open, setOpen] = useState(false);
  const [scroll, setScroll] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const on = () => setScroll(window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight));
    const esc = e => e.key === "Escape" && setOpen(false);
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("keydown", esc); };
  }, []);
  useEffect(() => setCopied(false), [items]);
  const update = (id, qty) => setQuote(items.map(i => i.id === id ? { ...i, qty } : i));
  const copy = async () => {
    const text = "Please quote for:\n" + items.map(i => `- ${i.name} (${i.id.toUpperCase()}): ${i.qty || 0} units`).join("\n");
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch {}
  };
  return <>
    <div className="progress" style={{ transform: `scaleX(${scroll})` }} />
    <div className="fabs">
      {scroll > 0.15 && <button onClick={() => window.scrollTo({ top: 0 })} aria-label="Back to top"><ArrowUp size={18} /></button>}
      <button className="fab-quote" onClick={() => setOpen(!open)}><ClipboardList size={18} /> Quote list ({items.length})</button>
    </div>
    {open && <aside className="drawer" aria-label="Quote list">
      <div className="drawer-head"><h2>Your quote list</h2><button onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button></div>
      {!items.length && <p>Your list is empty. Choose “Add to quote” on any product.</p>}
      {items.map(i => <div className="drawer-item" key={i.id}>
        <span>{i.name}</span>
        <input type="number" min="1" value={i.qty} onChange={e => update(i.id, e.target.value)} aria-label={`Quantity of ${i.name}`} />
        <button onClick={() => setQuote(items.filter(x => x.id !== i.id))} aria-label={`Remove ${i.name}`}><Trash2 size={16} /></button>
      </div>)}
      {items.length > 0 && <button className="btn btn-green" onClick={copy}>{copied ? "Enquiry copied" : "Copy enquiry"}</button>}
    </aside>}
  </>;
}
