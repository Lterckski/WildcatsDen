"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { Check, Clock, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/cart";
import { SizeChart } from "@/components/size-chart";
import { Swatch } from "@/components/swatch";
import { availableStock, focus, fullName, LOW_STOCK_THRESHOLD, peso, PICKUP, priceRange } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductView({ product: initialProduct, colors }: { product: Product; colors: Product[] }) {
  const cart = useCart();
  const initialIdx = Math.max(0, colors.findIndex((c) => c.id === initialProduct.id));
  const [colorIdx, setColorIdx] = useState(initialIdx);
  const product = colors[colorIdx] ?? initialProduct;

  const [image, setImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    product.variants.find((v) => availableStock(v) > 0)?.size ?? product.variants[0]?.size ?? "",
  );
  const [added, setAdded] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Match the currently selected size on the active colourway, falling back to first available size.
  const variant =
    product.variants.find((v) => v.size === selectedSize) ??
    product.variants.find((v) => availableStock(v) > 0) ??
    product.variants[0];

  const colorTotalAvail = product.variants.reduce((n, v) => n + availableStock(v), 0);
  const avail = variant ? availableStock(variant) : 0;
  const isPreorder = Boolean(variant && avail === 0);
  const isLow = Boolean(variant && avail > 0 && avail <= LOW_STOCK_THRESHOLD);
  const inBag = variant ? (cart.items.find((i) => i.variantId === variant.id)?.qty ?? 0) : 0;
  const canAdd = Boolean(variant && (isPreorder ? inBag < 10 : avail > inBag));

  const switchColor = (nextIdx: number) => {
    const next = colors[nextIdx];
    if (!next) return;
    setColorIdx(nextIdx);
    setImage(0);
    setAdded(false);
    // Keep URL in sync without triggering a slow server roundtrip
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/products/${next.slug}`);
    }
  };

  const add = () => {
    if (!variant || !canAdd) return;
    cart.add({
      variantId: variant.id,
      slug: product.slug,
      name: fullName(product),
      size: variant.size,
      price: variant.price,
      image: product.images[0] ?? "",
      qty: 1,
      stock: isPreorder ? 10 : avail,
      preorder: isPreorder,
    });
    setAdded(true);
    setJustAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <div className="rise mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-[1fr_420px] md:gap-12 md:px-8">
      <div className="flex flex-col-reverse gap-3 md:flex-row">
        {product.images.length > 1 && (
          <div className="flex gap-2 md:flex-col">
            {product.images.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setImage(i)}
                aria-label={`Photo ${i + 1}`}
                className={`relative aspect-[3/4] w-16 overflow-hidden rounded-xl bg-secondary ${i === image ? "ring-2 ring-maroon" : "opacity-60 hover:opacity-100"}`}
              >
                <Image src={src} style={{ objectPosition: focus(src) }} alt="" fill sizes="64px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
        <div className="relative aspect-[3/4] flex-1 overflow-hidden rounded-3xl bg-secondary outline-1 -outline-offset-1 outline-black/10">
          {/* All photos for the active colourway crossfade smoothly on switch. */}
          {product.images.map((src, n) => (
            <Image
              key={`${product.id}-${src}`}
              src={src}
              style={{ objectPosition: focus(src) }}
              alt={n === image ? fullName(product) : ""}
              fill
              priority={n === 0}
              sizes="(min-width: 768px) 60vw, 100vw"
              className={`object-cover transition-opacity duration-450 ease-out ${n === image ? "opacity-100" : "opacity-0"}`}
            />
          ))}
        </div>
      </div>

      <div className="md:sticky md:top-24 md:self-start">
        <p className="inline-block rounded-full bg-maroon px-3 py-1 text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
          {product.category}
        </p>
        <h1 className="mt-4 font-display text-5xl leading-none tracking-tight text-maroon-deep">{product.name}</h1>
        <p key={`${product.id}-${variant?.price}`} className="mt-4 animate-in fade-in text-3xl font-extrabold text-maroon">
          {variant ? peso(variant.price) : priceRange(product.variants)}
        </p>
        {product.description && (
          <p key={`${product.id}-desc`} className="mt-4 animate-in fade-in text-sm leading-relaxed text-muted-foreground duration-200">
            {product.description}
          </p>
        )}

        {colors.length > 1 && (
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between gap-2 text-sm">
              <p className="font-bold">Colour: {product.color}</p>
              <span
                key={`${product.id}-avail`}
                className={`animate-in fade-in text-xs font-semibold ${
                  colorTotalAvail === 0 ? "text-maroon" : colorTotalAvail <= LOW_STOCK_THRESHOLD ? "text-amber-700" : "text-muted-foreground"
                }`}
              >
                {colorTotalAvail === 0
                  ? "0 stocks left · Pre-order"
                  : `${colorTotalAvail} ${colorTotalAvail === 1 ? "stock" : "stocks"} left in ${product.color}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose colour">
              {colors.map((c, idx) => {
                const cAvail = c.variants.reduce((n, v) => n + availableStock(v), 0);
                const label = `${c.color || c.name} — ${cAvail === 0 ? "0 left (Pre-order)" : `${cAvail} stocks left`}`;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={idx === colorIdx}
                    aria-label={label}
                    title={label}
                    onClick={() => switchColor(idx)}
                    className="flex size-11 items-center justify-center rounded-full hover:scale-110"
                  >
                    <Swatch colors={c.swatch ?? []} selected={idx === colorIdx} outOfStock={cAvail === 0} size="size-8" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <fieldset className="mt-8">
          {/* Legend stays hidden: browsers position a fieldset legend specially, so the visible row is a normal flex line. */}
          <legend className="sr-only">Size</legend>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-bold" aria-hidden>
              Size{variant ? `: ${variant.size}` : ""}
            </p>
            {product.category === "Tees" && <SizeChart selected={variant?.size} />}
          </div>
          <div key={product.id} className="grid animate-in fade-in grid-cols-3 gap-2 duration-200">
            {product.variants.map((v) => {
              const vAvail = availableStock(v);
              const vOut = vAvail === 0;
              const vLow = vAvail > 0 && vAvail <= LOW_STOCK_THRESHOLD;
              const selected = v.id === variant?.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSelectedSize(v.size);
                    setAdded(false);
                  }}
                  aria-pressed={selected}
                  className={`flex flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-sm transition-all ${
                    selected
                      ? "border-maroon bg-maroon text-white shadow-sm"
                      : vOut
                        ? "border-dashed border-maroon/40 bg-maroon/[0.04] text-foreground hover:border-maroon"
                        : "border-border bg-white hover:-translate-y-0.5 hover:border-foreground"
                  }`}
                >
                  <span className="font-bold">{v.size}</span>
                  <span
                    className={`mt-0.5 text-[11px] font-medium ${
                      selected
                        ? "text-gold"
                        : vOut
                          ? "text-maroon"
                          : vLow
                            ? "text-amber-700"
                            : "text-muted-foreground"
                    }`}
                  >
                    {vOut ? "Pre-order" : `${vAvail} ${vAvail === 1 ? "stock" : "stocks"} left`}
                  </span>
                </button>
              );
            })}
          </div>

          {variant && (
            <div key={variant.id} className="mt-4 animate-in fade-in slide-in-from-top-1">
              {isPreorder ? (
                <div className="flex items-start gap-2.5 rounded-2xl border border-maroon/20 bg-maroon/[0.05] px-4 py-3 text-sm text-maroon-deep">
                  <Clock className="mt-0.5 size-4 shrink-0 text-maroon" />
                  <div>
                    <p className="font-bold">0 stocks left — Order in advance</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Reserve your {fullName(product)} ({variant.size}) now and we&apos;ll notify you as soon as the next batch is ready for pickup.
                    </p>
                  </div>
                </div>
              ) : isLow ? (
                <div className="flex items-center gap-2 rounded-2xl bg-gold/45 px-4 py-2.5 text-sm font-bold text-maroon-deep">
                  <Flame className="size-4 shrink-0 text-maroon" />
                  <span>
                    {avail} {avail === 1 ? "stock" : "stocks"} left — Limited stocks left, grab now!
                  </span>
                </div>
              ) : (
                <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                  <span className="size-2 rounded-full bg-emerald-600" />
                  {avail} stocks left in {product.color || product.name} ({variant.size}) · Ready to reserve
                </p>
              )}
            </div>
          )}
        </fieldset>

        <Button onClick={add} disabled={!canAdd} className="mt-7 h-14 w-full rounded-full text-sm font-bold tracking-wide shadow-xs hover:shadow-lg">
          {justAdded ? (
            <span key="added" className="flex items-center gap-2">
              <Check className="pop size-4" /> {isPreorder ? "RESERVED IN BAG" : "ADDED TO BAG"}
            </span>
          ) : !variant ? (
            "SELECT A SIZE"
          ) : !canAdd ? (
            "MAX IN YOUR BAG"
          ) : isPreorder ? (
            "ORDER IN ADVANCE · RESERVE SIZE"
          ) : (
            "ADD TO BAG"
          )}
        </Button>

        {added && (
          <p className="mt-3 animate-in fade-in slide-in-from-top-1 text-sm duration-300" role="status">
            {isPreorder ? "Advance reservation added to your bag." : "Added to your bag."}{" "}
            <Link href="/bag" className="link-underline font-semibold text-maroon">
              View bag
            </Link>
          </p>
        )}

        <div className="mt-8 rounded-2xl bg-secondary p-5 text-sm text-muted-foreground">
          <p><b className="text-foreground">Pickup only</b> at the {PICKUP}.</p>
          <p className="mt-2">Pay with GCash when you order, or in cash at pickup.</p>
        </div>
      </div>
    </div>
  );
}
