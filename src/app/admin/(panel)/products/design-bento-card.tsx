"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { SubmitButton } from "@/components/confirm-button";
import { Swatch } from "@/components/swatch";
import { buttonVariants } from "@/components/ui/button";
import { availableStock, priceRange, sortVariants } from "@/lib/format";
import type { Product } from "@/lib/types";
import { deleteProduct } from "../../actions";
import { StockControls } from "./stock-controls";

export function DesignBentoCard({ colors }: { colors: Product[] }) {
  const [selectedId, setSelectedId] = useState(colors[0]?.id ?? "");
  const active = colors.find((c) => c.id === selectedId) ?? colors[0];
  if (!active) return null;

  const sorted = sortVariants(active.variants);
  const designTotalOnHand = colors.reduce((n, c) => n + c.variants.reduce((m, v) => m + v.stock, 0), 0);
  const activeOnHand = sorted.reduce((n, v) => n + v.stock, 0);
  const activeReserved = sorted.reduce((n, v) => n + (v.reserved ?? 0), 0);
  const activePreordered = sorted.reduce((n, v) => n + (v.preordered ?? 0), 0);

  const thumbOf = (p: Product) => {
    const designThumb = p.images.find((u) => u.includes("-flat.") || u.includes("tote-cream"));
    return { src: designThumb ?? p.images[0], isDesign: Boolean(designThumb) };
  };

  return (
    <article
      className={`card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
        active.active ? "" : "opacity-65"
      }`}
    >
      {/* Top Row: Design Thumbnail, Title & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={`/admin/products/${active.id}`}
            className="group relative size-16 shrink-0 overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-2xs"
          >
            {colors.map((c) => {
              const { src, isDesign } = thumbOf(c);
              if (!src) return null;
              return (
                <Image
                  key={c.id}
                  src={src}
                  alt={c.id === active.id ? `${c.name}${c.color ? ` — ${c.color}` : ""}` : ""}
                  fill
                  sizes="64px"
                  className={`${isDesign ? "object-contain p-1" : "object-cover"} transition-[opacity,transform] duration-300 group-hover:scale-110 ${
                    c.id === active.id ? "opacity-100" : "opacity-0"
                  }`}
                />
              );
            })}
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/products/${active.id}`}
                className="truncate text-base font-bold text-foreground transition-colors hover:text-maroon"
              >
                {active.name}
              </Link>
              {colors.length > 1 && (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  {colors.length} colours · {designTotalOnHand} total
                </span>
              )}
              {!active.active && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Hidden
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{priceRange(sorted)}</span>
              <span>·</span>
              <span>
                <b className="text-foreground">{activeOnHand}</b> on hand
                {active.color ? ` (${active.color})` : ""}
              </span>
              {activeReserved > 0 && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-maroon">{activeReserved} reserved</span>
                </>
              )}
              {activePreordered > 0 && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-amber-700">{activePreordered} pre-order</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href={`/admin/products/${active.id}`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "h-8 gap-1.5 rounded-xl px-3 text-xs font-medium",
            })}
          >
            <Pencil className="size-3.5" />
            Edit{active.color ? ` ${active.color}` : ""}
          </Link>
          <form action={deleteProduct}>
            <input type="hidden" name="id" value={active.id} />
            <SubmitButton
              variant="ghost"
              size="icon-sm"
              confirm={`Remove "${active.name}${active.color ? ` — ${active.color}` : ""}" from inventory? Past order history will remain intact.`}
              aria-label={`Remove ${active.name}${active.color ? ` ${active.color}` : ""}`}
              className="rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </SubmitButton>
          </form>
        </div>
      </div>

      {/* Colourway Selector Pills */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/[0.05] pt-3.5" role="tablist" aria-label={`${active.name} colourways`}>
        {colors.map((c) => {
          const isSelected = c.id === active.id;
          const cAvail = c.variants.reduce((n, v) => n + availableStock(v), 0);
          const cOnHand = c.variants.reduce((n, v) => n + v.stock, 0);
          const cRes = c.variants.reduce((n, v) => n + (v.reserved ?? 0), 0);
          const cPre = c.variants.reduce((n, v) => n + (v.preordered ?? 0), 0);
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(c.id)}
              className={`press inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                isSelected
                  ? "border-maroon bg-maroon text-white shadow-xs"
                  : "border-black/[0.08] bg-secondary/45 text-foreground hover:-translate-y-0.5 hover:border-maroon/40 hover:bg-white"
              }`}
            >
              {c.swatch && c.swatch.length > 0 && (
                <Swatch colors={c.swatch} size="size-4" outOfStock={cAvail === 0} />
              )}
              <span>{c.color || "Default"}</span>
              <span
                className={`rounded-full px-1.5 py-0.25 text-[10px] font-bold tabular-nums ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : cAvail === 0
                      ? "bg-destructive/10 text-destructive"
                      : "bg-white text-muted-foreground"
                }`}
              >
                {cOnHand}
              </span>
              {cRes > 0 && (
                <span className={`text-[10px] font-bold ${isSelected ? "text-gold" : "text-maroon"}`}>
                  · {cRes} res
                </span>
              )}
              {cPre > 0 && (
                <span className={`text-[10px] font-bold ${isSelected ? "text-gold" : "text-amber-700"}`}>
                  · {cPre} pre
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Uniform 6-Column Size Grid for Selected Colourway */}
      <div
        key={active.id}
        className="mt-3.5 grid animate-in fade-in grid-cols-2 gap-2.5 duration-200 sm:grid-cols-3 lg:grid-cols-6"
      >
        {sorted.map((v) => (
          <StockControls key={v.id} variant={v} />
        ))}
      </div>
    </article>
  );
}
