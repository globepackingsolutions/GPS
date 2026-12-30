import { ArrowUpRight } from "lucide-react";

const finishes = [
  ["amber", "Tinted glass", "A warm blush-amber tone that gives oils, syrups and fragrances a signature look.", "tinted glass bottles", "Amber tinted glass bottle"],
  ["textured", "Textured glass", "A raised dot pattern that catches the light and invites people to pick it up.", "textured glass bottles", "Clear glass bottle with a raised dot pattern"],
  ["ribbed", "Ribbed glass", "Fine vertical lines for jars that feel crafted, from candles to gourmet foods.", "ribbed glass jars", "Ribbed clear glass jar holding dried flowers"]
];

export function Finishes() {
  return <section className="section finishes"><div className="wrap">
    <div className="section-heading"><div><p className="eyebrow">SIGNATURE FINISHES</p><h2>Glass with<br /><em>a little character.</em></h2></div><p>Colour and texture help your product stand apart. Ask us what is available in your size.</p></div>
    <div className="finish-grid">{finishes.map(([id, title, text, query, alt], i) =>
      <a className="finish-card" key={id} href={`/?product=${encodeURIComponent(query)}#inquiry`}>
        <span className="finish-photo"><img src={`/images/finish-${id}.jpg`} alt={alt} width="800" height="1200" loading="lazy" /></span>
        <div className="finish-text"><small>0{i + 1}</small><h3>{title}</h3><p>{text}</p><span>Ask about this finish <ArrowUpRight size={15} /></span></div>
      </a>)}
    </div>
  </div></section>;
}
