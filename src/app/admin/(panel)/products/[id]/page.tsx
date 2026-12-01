import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { SubmitButton } from "@/components/confirm-button";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { sortVariants } from "@/lib/format";
import type { Product } from "@/lib/types";
import { deleteProduct } from "../../../actions";
import { ProductForm } from "./product-form";

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireStaff();
  const { id } = await params;
  let product: Product | null = null;
  if (id !== "new") {
    const { data } = await (await db()).from("products").select("*, variants(*)").eq("id", id).maybeSingle();
    if (!data) notFound();
    product = { ...(data as Product), variants: sortVariants((data as Product).variants) };
  }
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/admin/products" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
          ← Back to inventory
        </Link>
        {product && (
          <form action={deleteProduct}>
            <input type="hidden" name="id" value={product.id} />
            <input type="hidden" name="redirect" value="1" />
            <SubmitButton
              variant="destructive"
              size="sm"
              confirm={`Remove "${product.name}" from inventory? Past order records stay intact.`}
              className="gap-1.5 rounded-xl"
            >
              <Trash2 className="size-3.5" />
              Remove product
            </SubmitButton>
          </form>
        )}
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">{product ? product.name : "New product"}</h1>
      {/* Remount after each save so the form starts from what was stored (new photo URLs, new size ids). */}
      <ProductForm key={JSON.stringify(product)} product={product} saved={(await searchParams).saved === "1"} />
    </div>
  );
}
