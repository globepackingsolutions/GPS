"use client";
import { useState } from "react";

const sizes = [50, 100, 150, 200, 250, 350, 380, 400, 450, 1000];
const steps = [["Share your idea", "Tell us the product, size and quantity."], ["Pick a format", "Shortlist jars or bottles and closures."], ["Check a sample", "Confirm fit and finish before ordering."], ["Order in bulk", "Agree on packing and delivery."]];

export function Extras() {
  const [litres, setLitres] = useState(100);
  const [size, setSize] = useState(250);
  const [spare, setSpare] = useState(5);
  const units = Math.ceil(Math.ceil((Math.max(0, litres) * 1000) / size) * (100 + spare) / 100);
  return <>
    <section className="section"><div className="wrap">
      <h2 className="title">From idea to <em>delivery.</em></h2>
      <ol className="steps">{steps.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
    </div></section>
    <section className="section estimator"><div className="wrap intro-grid">
      <div><h2 className="title">How many jars <em>do you need?</em></h2><p>Enter your batch volume and pick a size.</p></div>
      <div className="calc">
        <label>Batch volume (litres)<input type="number" min="0" value={litres} onChange={e => setLitres(Number(e.target.value))} /></label>
        <label>Container size<select value={size} onChange={e => setSize(Number(e.target.value))}>{sizes.map(s => <option key={s} value={s}>{s} ML</option>)}</select></label>
        <label>Spare for breakage: {spare}%<input type="range" min="0" max="15" value={spare} onChange={e => setSpare(Number(e.target.value))} /></label>
        <output>{units.toLocaleString("en-IN")} <small>containers</small></output>
      </div>
    </div></section>
  </>;
}
