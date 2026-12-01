import Link from "next/link";
import { BookmarkCheck, Box, Clock, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { availableStock, byDesign, LOW_STOCK_THRESHOLD } from "@/lib/format";
import type { Product } from "@/lib/types";
import { DesignBentoCard } from "./design-bento-card";

export default async function ProductsPage() {
  await requireStaff();
  const { data } = await (await db()).from("products").select("*, variants(*)").order("category").order("created_at");
  const products = (data ?? []) as Product[];
  const activeVariants = products.filter((p) => p.active).flatMap((p) => p.variants);
  const totalOnHand = activeVariants.reduce((n, v) => n + v.stock, 0);
  const totalReserved = activeVariants.reduce((n, v) => n + (v.reserved ?? 0), 0);
  const totalAvailable = activeVariants.reduce((n, v) => n + availableStock(v), 0);
  const totalPreordered = activeVariants.reduce((n, v) => n + (v.preordered ?? 0), 0);
  const lowSizes = activeVariants.filter((v) => availableStock(v) <= LOW_STOCK_THRESHOLD).length;
  const categories = [...new Set(products.map((p) => p.category))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Inventory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Grouped by design — switch colours and adjust per-size on-hand stock directly inside each card.
          </p>
        </div>
        <Link href="/admin/products/new" className={buttonVariants({ className: "h-10 gap-1.5 rounded-xl px-4 font-semibold shadow-xs" })}>
          <Plus className="size-4" />
          Add product
        </Link>
      </div>

      {/* Bento Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div style={{ animationDelay: "0ms" }} className="group rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Overall on-hand</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-secondary text-foreground transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <Box className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight">{totalOnHand}</p>
          <p className="mt-1 text-xs text-muted-foreground">Physical stock at SSG Office</p>
        </div>

        <div style={{ animationDelay: "50ms" }} className="group rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Reserved</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-maroon/10 text-maroon transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
              <BookmarkCheck className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-maroon">{totalReserved}</p>
          <p className="mt-1 text-xs text-muted-foreground">Held for active orders</p>
        </div>

        <div style={{ animationDelay: "100ms" }} className="group rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Available now</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <Box className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-emerald-700">{totalAvailable}</p>
          <p className="mt-1 text-xs text-muted-foreground">{lowSizes} low or 0-stock sizes</p>
        </div>

        <div style={{ animationDelay: "150ms" }} className="group rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Advance pre-orders</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-gold/30 text-maroon-deep transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
              <Clock className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-maroon-deep">{totalPreordered}</p>
          <p className="mt-1 text-xs text-muted-foreground">Awaiting next restock</p>
        </div>
      </div>

      {/* Grouped Design Bento Cards (one bento per design, colourway tabs + size grid inside) */}
      {products.length === 0 ? (
        <div className="rounded-2xl border border-black/[0.06] bg-white py-14 text-center text-sm text-muted-foreground">
          No products yet. Click &ldquo;Add product&rdquo; to create your first item.
        </div>
      ) : (
        <div className="space-y-8">
          {categories.map((category) => {
            const catProducts = products.filter((p) => p.category === category);
            const designGroups = byDesign(catProducts);
            return (
              <section key={category} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase">{category}</h2>
                  <span className="text-xs text-muted-foreground">
                    {designGroups.length} {designGroups.length === 1 ? "design" : "designs"} · {catProducts.length}{" "}
                    {catProducts.length === 1 ? "colourway" : "colourways"}
                  </span>
                </div>

                <div className="space-y-4">
                  {designGroups.map((colors) => (
                    <DesignBentoCard key={colors[0].design || colors[0].id} colors={colors} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
