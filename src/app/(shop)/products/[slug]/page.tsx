import { notFound } from "next/navigation";
import { getColors, getProduct, getProducts } from "@/lib/catalog";
import { ProductView } from "./product-view";

// Every product page is built ahead of time and refreshed at most every minute, or right away after
// an order or a stock edit, so opening a product or switching colour is instant.
export const revalidate = 60;

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const colors = product.design ? await getColors(product.design) : [product];
  return <ProductView key={product.id} product={product} colors={colors} />;
}
