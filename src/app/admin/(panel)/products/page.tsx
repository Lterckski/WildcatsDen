import Link from "next/link";
import { BookmarkCheck, Box, Clock, Plus, Truck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { availableStock, byDesign, LOW_STOCK_THRESHOLD, manilaDay } from "@/lib/format";
import type { Product, StockBatch } from "@/lib/types";
import { DeliveredBatchModal } from "./delivered-batch-modal";
import { DesignBentoCard } from "./design-bento-card";

export default async function ProductsPage() {
  const me = await requireStaff();
  const supabase = await db();
  const [{ data }, { data: batchRows }] = await Promise.all([
    supabase.from("products").select("*, variants(*)").order("category").order("created_at"),
    supabase
      .from("stock_batches")
      .select("*, stock_batch_items(*)")
      .order("date_received", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const products = (data ?? []) as Product[];
  const batches = (batchRows ?? []) as StockBatch[];
  const activeVariants = products.filter((p) => p.active).flatMap((p) => p.variants);
  const totalOnHand = activeVariants.reduce((n, v) => n + v.stock, 0);
  const totalReserved = activeVariants.reduce((n, v) => n + (v.reserved ?? 0), 0);
  const totalAvailable = activeVariants.reduce((n, v) => n + availableStock(v), 0);
  const totalPreordered = activeVariants.reduce((n, v) => n + (v.preordered ?? 0), 0);
  const lowSizes = activeVariants.filter((v) => availableStock(v) <= LOW_STOCK_THRESHOLD).length;
  const categories = [...new Set(products.map((p) => p.category))];

  // Auto-suggest next batch number (starts at 2 since Batch 1 was delivered 11/19/2026)
  const numericBatches = batches.map((b) => Number(b.batch_no)).filter((n) => Number.isFinite(n));
  const nextBatchNo = String(numericBatches.length > 0 ? Math.max(...numericBatches) + 1 : 2);
  const today = manilaDay(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Inventory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Grouped by design — adjust single sizes inline or log a full delivered batch in bulk.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DeliveredBatchModal
            products={products}
            defaultBatchNo={nextBatchNo}
            defaultDate={today}
            defaultReceivedBy={me.full_name || me.email}
          />
          <Link href="/admin/products/new" className={buttonVariants({ className: "h-10 gap-1.5 rounded-xl px-4 font-semibold shadow-xs" })}>
            <Plus className="size-4" />
            Add product
          </Link>
        </div>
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

      {/* Delivered Batches History Bento */}
      <section className="rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-maroon/10 text-maroon">
              <Truck className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold">Delivered Batches Log</h2>
              <p className="text-xs text-muted-foreground">
                Every bulk stock delivery logged via &ldquo;Log delivered batch&rdquo; appears here.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
            {batches.length} {batches.length === 1 ? "batch" : "batches"} logged
          </span>
        </div>

        {batches.length === 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">
            No batches logged in the website yet. Click <b>Log delivered batch</b> above when Batch 2 arrives.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {batches.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-black/[0.06] bg-secondary/30 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-maroon px-2.5 py-0.5 font-bold text-white">
                      Batch {b.batch_no}
                    </span>
                    <span className="font-semibold text-foreground">{b.date_received}</span>
                    <span className="text-muted-foreground">· Received by <b className="text-foreground">{b.received_by || "—"}</b></span>
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700">
                      {b.status}
                    </span>
                    {b.remarks && <span className="text-muted-foreground">· {b.remarks}</span>}
                  </div>
                  <span className="rounded-full bg-gold/40 px-2.5 py-0.5 font-mono font-bold text-maroon-deep">
                    +{b.total_qty} units
                  </span>
                </div>
                {b.stock_batch_items && b.stock_batch_items.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {b.stock_batch_items.map((it) => (
                      <span
                        key={it.id}
                        className="rounded-lg border border-black/[0.06] bg-white px-2 py-1 text-[11px]"
                      >
                        <span className="font-medium">{it.product_name}</span>{" "}
                        <span className="font-mono font-bold text-maroon">{it.size}</span>{" "}
                        <span className="font-semibold">+{it.qty}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
