import { notFound } from "next/navigation";
import { getColors, getProduct } from "@/lib/catalog";
import { ProductView } from "./product-view";

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const colors = product.design ? await getColors(product.design) : [product];
  return <ProductView key={product.id} product={product} colors={colors} />;
}
