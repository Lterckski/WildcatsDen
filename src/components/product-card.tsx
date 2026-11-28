"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, ViewTransition } from "react";
import { focus, priceRange } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Swatch } from "./swatch";

/** One card per design; the colour circles switch which colourway it shows. */
export function ProductCard({ colors }: { colors: Product[] }) {
  const [i, setI] = useState(0);
  const product = colors[i];
  const soldOut = product.variants.every((v) => v.stock === 0);
  const low = !soldOut && product.variants.some((v) => v.stock > 0 && v.stock <= 5);
  return (
    <div className="group reveal">
      <Link href={`/products/${product.slug}`} className="block">
        {/* Its own hover group, so only the photo itself (not the colour circles or text) swaps to the model. */}
        {/* Named so the photo morphs into the product page's main photo on navigation. */}
        <ViewTransition name={`photo-${product.slug}`}>
        <div className="group/photo relative aspect-[3/4] overflow-hidden rounded-2xl bg-secondary outline-1 -outline-offset-1 outline-black/10">
          {/* Every colour's photo is stacked so switching colours crossfades instead of popping. */}
          {colors.map((c, n) => c.images[0] && (
            <Image key={c.id} src={c.images[0]} alt={n === i ? `${c.name}, ${c.color}` : ""} fill sizes="(min-width: 1024px) 25vw, 50vw" className={`object-cover transition-[opacity,scale] ease-out [transition-duration:300ms,700ms] group-hover/photo:scale-[1.04] ${n === i ? "opacity-100" : "opacity-0"}`} />
          ))}
          {/* Model photo on hover; touch screens keep the product photo. */}
          {product.images[1] && (
            <Image src={product.images[1]} style={{ objectPosition: focus(product.images[1]) }} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover opacity-0 transition-[opacity,scale] ease-out group-hover/photo:scale-[1.04] group-hover/photo:opacity-100 [transition-duration:300ms,700ms] [@media(hover:none)]:hidden" />
          )}
          {(soldOut || low) && (
            <span className={`absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide ${soldOut ? "bg-white text-foreground" : "bg-gold text-maroon-deep"}`}>
              {soldOut ? "SOLD OUT" : "SELLING FAST"}
            </span>
          )}
        </div>
        </ViewTransition>
      </Link>
      {/* Shown even for one colour so every card lines up. */}
      {(
        <div className="mt-3 flex gap-1" role="radiogroup" aria-label={`${product.name} colours`}>
          {colors.map((c, n) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={n === i}
              aria-label={c.color}
              title={c.color}
              onClick={() => setI(n)}
              className="flex size-8 items-center justify-center rounded-full"
            >
              <Swatch colors={c.swatch} selected={n === i} />
            </button>
          ))}
        </div>
      )}
      <Link href={`/products/${product.slug}`} className="mt-2 block space-y-1">
        <h3 className="text-sm font-semibold leading-snug transition-colors group-hover:text-maroon">{product.name}</h3>
        <p className="text-xs text-muted-foreground">{colors.length > 1 ? `${colors.length} colours · ${product.color}` : product.color}</p>
        <p className="text-base font-extrabold text-maroon">{priceRange(product.variants)}</p>
      </Link>
    </div>
  );
}
