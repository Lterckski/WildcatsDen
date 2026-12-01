"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { availableStock, focus, LOW_STOCK_THRESHOLD, priceRange } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Swatch } from "./swatch";

/** One card per design; the colour circles switch which colourway and stock count it shows. */
export function ProductCard({ colors }: { colors: Product[] }) {
  const firstInStock = colors.findIndex((c) => c.variants.some((v) => availableStock(v) > 0));
  const [i, setI] = useState(firstInStock >= 0 ? firstInStock : 0);
  const product = colors[i] ?? colors[0];
  const availList = product.variants.map((v) => availableStock(v));
  const totalAvail = availList.reduce((n, a) => n + a, 0);
  const allOut = totalAvail === 0;
  const low = !allOut && availList.some((a) => a > 0 && a <= LOW_STOCK_THRESHOLD);

  return (
    <div className="group reveal">
      <Link href={`/products/${product.slug}`} className="press block">
        {/* Its own hover group, so only the photo itself (not the colour circles or text) swaps to the model. */}
        <div className="group/photo relative aspect-[3/4] overflow-hidden rounded-2xl bg-secondary outline-1 -outline-offset-1 outline-black/10 transition-all duration-300 group-hover/photo:-translate-y-1 group-hover/photo:shadow-lg">
          {/* Every colour's photo is stacked so switching colours crossfades instead of popping. */}
          {colors.map((c, n) => c.images[0] && (
            <Image
              key={c.id}
              src={c.images[0]}
              alt={n === i ? `${c.name}${c.color ? `, ${c.color}` : ""}` : ""}
              fill
              sizes="(min-width: 1024px) 25vw, 50vw"
              className={`object-cover transition-[opacity,scale] ease-out [transition-duration:450ms,700ms] group-hover/photo:scale-[1.04] ${n === i ? "opacity-100" : "opacity-0"}`}
            />
          ))}
          {/* Model photo on hover; touch screens keep the product photo. */}
          {product.images[1] && (
            <Image
              src={product.images[1]}
              style={{ objectPosition: focus(product.images[1]) }}
              alt=""
              fill
              sizes="(min-width: 1024px) 25vw, 50vw"
              className="object-cover opacity-0 transition-[opacity,scale] ease-out group-hover/photo:scale-[1.04] group-hover/photo:opacity-100 [transition-duration:450ms,700ms] [@media(hover:none)]:hidden"
            />
          )}
          {allOut ? (
            <span
              key={`${product.id}-out`}
              className="animate-in fade-in absolute top-3 left-3 rounded-full bg-maroon px-3 py-1 text-[11px] font-bold tracking-wide text-gold shadow-sm"
            >
              PRE-ORDER OPEN
            </span>
          ) : low ? (
            <span
              key={`${product.id}-low`}
              className="animate-in fade-in absolute top-3 left-3 rounded-full bg-gold px-3 py-1 text-[11px] font-bold tracking-wide text-maroon-deep shadow-sm"
            >
              LIMITED STOCKS LEFT
            </span>
          ) : null}
        </div>
      </Link>

      {/* Shown even for one colour so every card lines up; each swatch reflects that colour's availability. */}
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label={`${product.name} colours`}>
        {colors.map((c, n) => {
          const cAvail = c.variants.reduce((sum, v) => sum + availableStock(v), 0);
          const label = `${c.color || c.name} — ${cAvail === 0 ? "Pre-order" : `${cAvail} left`}`;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={n === i}
              aria-label={label}
              title={label}
              onClick={() => setI(n)}
              className="flex size-8 items-center justify-center rounded-full hover:scale-110"
            >
              <Swatch colors={c.swatch ?? []} selected={n === i} outOfStock={cAvail === 0} />
            </button>
          );
        })}
      </div>

      <Link href={`/products/${product.slug}`} className="mt-2 block space-y-1">
        <h3 className="text-sm font-semibold leading-snug transition-colors group-hover:text-maroon">{product.name}</h3>
        <div key={product.id} className="animate-in fade-in flex items-center justify-between gap-2 text-xs text-muted-foreground duration-200">
          <span>{colors.length > 1 ? `${colors.length} colours · ${product.color}` : product.color}</span>
          <span className={allOut ? "font-semibold text-maroon" : low ? "font-semibold text-amber-700" : ""}>
            {allOut ? "0 left · Pre-order" : `${totalAvail} ${totalAvail === 1 ? "stock" : "stocks"} left`}
          </span>
        </div>
        <p key={`${product.id}-price`} className="animate-in fade-in text-base font-extrabold text-maroon duration-200">
          {priceRange(product.variants)}
        </p>
      </Link>
    </div>
  );
}
