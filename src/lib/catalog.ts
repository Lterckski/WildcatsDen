import "server-only";
import { cache } from "react";
import { publicDb } from "./supabase/server";
import { sortVariants } from "./format";
import type { Product } from "./types";

export const getProducts = cache(async (): Promise<Product[]> => {
  const supabase = publicDb();
  const { data, error } = await supabase
    .from("products")
    .select("*, variants(*)")
    .eq("active", true)
    .order("created_at");
  if (error) throw error;
  return (data as Product[]).map((p) => ({
    ...p,
    design: p.design ?? "",
    color: p.color ?? "",
    swatch: p.swatch ?? [],
    variants: sortVariants(p.variants),
  }));
});

/** The other colourways of a design, in catalog order. */
export async function getColors(design: string): Promise<Product[]> {
  return (await getProducts()).filter((p) => p.design === design);
}

export async function getProduct(slug: string): Promise<Product | null> {
  const products = await getProducts();
  return products.find((p) => p.slug === slug) ?? null;
}
