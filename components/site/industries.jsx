"use client";
import { useEffect, useRef } from "react";
import { ArrowUpRight, Check } from "lucide-react";

const industries = [
  { id: "pharma", title: "Pharmaceuticals", alt: "Amber and clear glass medicine bottles", query: "pharmaceutical glass bottles",
    text: "Syrups, tinctures and formulations need packaging that is clean and dependable. Amber glass helps shield light-sensitive contents, while clear glass lets you check what is inside.",
    points: ["Amber and clear bottles", "Syrup, tablet and dropper formats", "Specifications confirmed for each order"] },
  { id: "food", title: "Food", alt: "Honey, oil, milk and spices in glass jars and bottles", query: "food grade glass jars and bottles",
    text: "From honey and ghee to pickles, sauces and spices, glass keeps flavour true and puts your ingredients on show.",
    points: ["Jars for honey, ghee and spreads", "Bottles for oils, sauces and drinks", "Reusable and recyclable"] },
  { id: "cosmetics", title: "Cosmetics", alt: "Tinted and ribbed glass bottles styled with cotton and lavender", query: "cosmetic glass bottles and jars",
    text: "Creams, serums and fragrances deserve a container that feels as good as it looks. Tint and texture give your range its own identity.",
    points: ["Perfume and essence bottles", "Jars for creams and candles", "Tinted and textured options on request"] }
];

export function Industries() {
  const root = useRef(null);
  useEffect(() => {
    const el = root.current;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("animate");
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      seen.unobserve(e.target);
    }), { threshold: 0.2 });
    el.querySelectorAll("[data-reveal]").forEach(node => seen.observe(node));
    let frame = 0;
    const drift = () => {
      frame = 0;
      el.querySelectorAll(".industry-photo").forEach(photo => {
        const r = photo.getBoundingClientRect();
        const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight));
        photo.style.setProperty("--drift", `${(p * -28).toFixed(1)}px`);
      });
    };
    const onScroll = () => { frame ||= requestAnimationFrame(drift); };
    window.addEventListener("scroll", onScroll, { passive: true });
    drift();
    return () => { seen.disconnect(); window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  return <section className="section industries" id="about" ref={root}><div className="wrap">
    <div className="industries-head" data-reveal>
      <p className="eyebrow">A LITTLE ABOUT US · SINCE 1993</p>
      <h2>Trusted glass for<br /><em>three industries.</em></h2>
      <p>Established in 1993, Globe Packing Solutions supplies glass jars and bottles for pharmaceutical, food and cosmetic products.</p>
    </div>
    {industries.map((item, i) =>
      <article className="industry" key={item.id} data-reveal>
        <div className="industry-photo"><img src={`/images/industry-${item.id}.jpg`} alt={item.alt} /></div>
        <div className="industry-copy">
          <span className="industry-number">0{i + 1}</span>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
          <ul>{item.points.map(point => <li key={point}><Check size={16} />{point}</li>)}</ul>
          <a className="text-link" href={`/?product=${encodeURIComponent(item.query)}#inquiry`}>ENQUIRE NOW <ArrowUpRight size={16} /></a>
        </div>
      </article>)}
  </div></section>;
}
