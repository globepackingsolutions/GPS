import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/site/header";
import { Footer } from "@/components/site/footer";
import { SimilarProducts } from "@/components/products/SimilarProducts";

export const metadata = {
  title: "Similar Products | Globe Packing Solutions",
  description: "Explore visually similar glass bottles and jars matched by shape, proportions, neck design, and finish.",
};

export default async function SimilarProductsPage({ searchParams }) {
  const params = await searchParams;
  const imageId = typeof params?.imageId === "string" ? params.imageId : "";

  return (
    <>
      <Header />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow light-eyebrow">VISUAL SIMILARITY SEARCH</p>
          <h1>
            Similar <em>Products.</em>
          </h1>
          <p>
            Glass formats matched by silhouette, neck and shoulder profile,
            closure style, and proportions.
          </p>
          <div className="breadcrumb">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/products">Our Products</Link>
            <span>/</span>
            <span>Similar Products</span>
          </div>
        </div>
      </section>
      <Suspense fallback={<div className="wrap section">Loading visual matches...</div>}>
        <SimilarProducts imageId={imageId} />
      </Suspense>
      <Footer />
    </>
  );
}
