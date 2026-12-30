"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";

const captions = [
  ["Clarity you can see", "Glass lets your product’s true colour do the selling."],
  ["Made for pouring", "Bottles and carafes for juices, oils, milk and more."],
  ["Ready to refill", "A container customers are happy to keep and use again."]
];

export function Hero() {
  const video = useRef(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    video.current.muted = true;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.current.play().catch(() => {});
  }, []);
  return <section className="hero">
    <div className="wrap hero-inner">
      <div className="hero-copy">
        <h1>Let your product<br />shine <em>through.</em></h1>
        <p className="hero-subtitle">Glass jars and bottles for growing brands</p>
        <p>Honey, ghee, spices, juice or perfume: find a glass format that protects what you make and shows it at its best.</p>
        <div className="hero-actions"><Link className="btn btn-green" href="/products">Explore our products <ArrowUpRight size={17} /></Link><Link className="btn btn-outline" href="/#inquiry">Get a quote <ArrowRight size={17} /></Link></div>
      </div>
      <figure className="hero-media">
        <video ref={video} className="hero-video" src="/videos/hero.mp4" poster="/images/hero-poster.jpg" muted loop playsInline preload="auto" disablePictureInPicture disableRemotePlayback aria-hidden="true"
          onTimeUpdate={e => setN(Math.min(2, Math.floor(e.target.currentTime / (e.target.duration / 3)) || 0))} />
        <figcaption className="hero-caption"><strong>{captions[n][0]}</strong><span>{captions[n][1]}</span></figcaption>
      </figure>
    </div>
  </section>;
}
