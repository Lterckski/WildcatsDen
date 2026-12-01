"use client";

import { useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { availableStock, LOW_STOCK_THRESHOLD } from "@/lib/format";
import type { Variant } from "@/lib/types";
import { adjustStock } from "../../actions";

export function StockControls({ variant }: { variant: Variant }) {
  const [pending, startTransition] = useTransition();
  const reserved = variant.reserved ?? 0;
  const preordered = variant.preordered ?? 0;
  const avail = availableStock(variant);

  const step = (delta: number) => {
    const fd = new FormData();
    fd.set("variant_id", variant.id);
    fd.set("delta", String(delta));
    startTransition(() => adjustStock(fd));
  };

  const tone =
    avail === 0
      ? "border-destructive/30 bg-destructive/[0.03]"
      : avail <= LOW_STOCK_THRESHOLD
        ? "border-amber-400/50 bg-amber-50/50"
        : "border-black/[0.07] bg-secondary/35";

  return (
    <div
      className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 transition-all duration-150 hover:border-maroon/30 hover:bg-white hover:shadow-xs ${tone} ${pending ? "opacity-60" : ""}`}
      title={`On hand: ${variant.stock} · Reserved: ${reserved} · Available: ${avail}${preordered > 0 ? ` · Pre-orders: ${preordered}` : ""}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs font-bold tracking-tight text-foreground">{variant.size}</span>
        {reserved > 0 ? (
          <span className="rounded-full bg-maroon/10 px-1.5 py-0.5 text-[10px] font-semibold text-maroon">
            {reserved} res
          </span>
        ) : preordered > 0 ? (
          <span className="rounded-full bg-gold/40 px-1.5 py-0.5 text-[10px] font-semibold text-maroon-deep">
            {preordered} pre
          </span>
        ) : avail === 0 ? (
          <span className="text-[10px] font-semibold text-destructive">Out</span>
        ) : avail <= LOW_STOCK_THRESHOLD ? (
          <span className="text-[10px] font-semibold text-amber-700">Low</span>
        ) : (
          <span className="text-[10px] text-muted-foreground">₱{variant.price}</span>
        )}
      </div>

      <div className="flex items-center justify-between rounded-lg bg-white px-1 py-0.5 ring-1 ring-black/[0.06]">
        <button
          type="button"
          disabled={pending || variant.stock <= 0}
          onClick={() => step(-1)}
          aria-label={`Remove 1 from ${variant.size}`}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30 sm:size-6"
        >
          <Minus className="size-3.5" />
        </button>
        <span className="font-mono text-sm font-bold tabular-nums">{variant.stock}</span>
        <button
          type="button"
          disabled={pending}
          onClick={() => step(1)}
          aria-label={`Add 1 to ${variant.size}`}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30 sm:size-6"
        >
          <Plus className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
