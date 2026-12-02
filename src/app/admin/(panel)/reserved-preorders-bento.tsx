"use client";

import Link from "next/link";
import { useState } from "react";
import { BookmarkCheck, ChevronRight, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { Swatch } from "@/components/swatch";

export interface ReservedSizeEntry {
  id: string;
  size: string;
  sort: number;
  reserved: number;
  preordered: number;
  available: number;
}

export interface ReservedColorGroup {
  key: string;
  color: string;
  swatch: string[];
  reserved: number;
  preordered: number;
  sizes: ReservedSizeEntry[];
}

export interface ReservedDesignGroup {
  key: string;
  name: string;
  reserved: number;
  preordered: number;
  colors: ReservedColorGroup[];
}

export interface ReservedCategoryGroup {
  key: string;
  category: string;
  reserved: number;
  preordered: number;
  designs: ReservedDesignGroup[];
}

function CountBadges({ reserved, preordered }: { reserved: number; preordered: number }) {
  return (
    <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
      {reserved > 0 && (
        <span className="rounded-full bg-maroon/10 px-2.5 py-0.5 text-[11px] font-semibold text-maroon">
          {reserved} reserved
        </span>
      )}
      {preordered > 0 && (
        <span className="rounded-full bg-gold/35 px-2.5 py-0.5 text-[11px] font-semibold text-maroon-deep">
          {preordered} pre-order
        </span>
      )}
    </span>
  );
}

function AccordionBody({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

export function ReservedPreordersBento({
  categories,
  totalReserved,
  totalPreordered,
}: {
  categories: ReservedCategoryGroup[];
  totalReserved: number;
  totalPreordered: number;
}) {
  const [openCategories, setOpenCategories] = useState<Set<string>>(() => new Set());
  const [openDesigns, setOpenDesigns] = useState<Set<string>>(() => new Set());
  const [openColors, setOpenColors] = useState<Set<string>>(() => new Set());

  const allCategoryKeys = categories.map((c) => c.key);
  const allDesignKeys = categories.flatMap((c) => c.designs.map((d) => d.key));
  const allColorKeys = categories.flatMap((c) => c.designs.flatMap((d) => d.colors.map((co) => co.key)));

  const allExpanded =
    allCategoryKeys.length > 0 &&
    allCategoryKeys.every((k) => openCategories.has(k)) &&
    allDesignKeys.every((k) => openDesigns.has(k)) &&
    allColorKeys.every((k) => openColors.has(k));

  function toggleSet(setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleExpandToggle() {
    if (allExpanded) {
      setOpenCategories(new Set());
      setOpenDesigns(new Set());
      setOpenColors(new Set());
    } else {
      setOpenCategories(new Set(allCategoryKeys));
      setOpenDesigns(new Set(allDesignKeys));
      setOpenColors(new Set(allColorKeys));
    }
  }

  return (
    <section
      style={{ animationDelay: "180ms" }}
      className="rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-maroon/10 text-maroon">
            <BookmarkCheck className="size-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold">Reserved &amp; Advance Pre-orders</h2>
            <p className="text-xs text-muted-foreground">
              Held for active orders — overall shelf stock deducts only when staff release &amp; mark an order claimed.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-maroon/10 px-3 py-1 text-xs font-semibold text-maroon">
            {totalReserved} reserved
          </span>
          <span className="rounded-full bg-gold/35 px-3 py-1 text-xs font-semibold text-maroon-deep">
            {totalPreordered} advance pre-orders
          </span>
          {categories.length > 0 && (
            <button
              type="button"
              onClick={handleExpandToggle}
              className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-secondary/40 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-secondary hover:text-foreground"
            >
              {allExpanded ? <ChevronsDownUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5" />}
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          )}
          <Link
            href="/admin/products"
            className="rounded-full border border-black/[0.08] px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            Manage inventory →
          </Link>
        </div>
      </div>

      {categories.length > 0 ? (
        <div className="mt-4 space-y-2">
          {categories.map((cat) => {
            const catOpen = openCategories.has(cat.key);
            const sizeCount = cat.designs.reduce(
              (n, d) => n + d.colors.reduce((m, c) => m + c.sizes.length, 0),
              0,
            );
            return (
              <div
                key={cat.key}
                className="rounded-xl border border-black/[0.06] bg-secondary/40 transition-colors"
              >
                {/* Level 1: Category (e.g. Tees, Bags) */}
                <button
                  type="button"
                  aria-expanded={catOpen}
                  onClick={() => toggleSet(setOpenCategories, cat.key)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-secondary/70"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ChevronRight
                      className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                        catOpen ? "rotate-90 text-maroon" : ""
                      }`}
                    />
                    <span className="text-sm font-bold tracking-tight">{cat.category}</span>
                    <span className="text-xs text-muted-foreground">
                      {cat.designs.length} {cat.designs.length === 1 ? "design" : "designs"} · {sizeCount}{" "}
                      {sizeCount === 1 ? "size" : "sizes"}
                    </span>
                  </span>
                  <CountBadges reserved={cat.reserved} preordered={cat.preordered} />
                </button>

                <AccordionBody open={catOpen}>
                  <div className="space-y-2 px-3 pb-3 pt-1">
                    {cat.designs.map((design) => {
                      const designOpen = openDesigns.has(design.key);
                      return (
                        <div
                          key={design.key}
                          className="rounded-xl border border-black/[0.06] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.02)]"
                        >
                          {/* Level 2: Design type (e.g. CIT University Tee) */}
                          <button
                            type="button"
                            aria-expanded={designOpen}
                            onClick={() => toggleSet(setOpenDesigns, design.key)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-secondary/35"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <ChevronRight
                                className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                                  designOpen ? "rotate-90 text-maroon" : ""
                                }`}
                              />
                              <span className="truncate text-xs font-bold sm:text-sm">{design.name}</span>
                              <span className="shrink-0 text-[11px] text-muted-foreground">
                                {design.colors.length} {design.colors.length === 1 ? "colour" : "colours"}
                              </span>
                            </span>
                            <CountBadges reserved={design.reserved} preordered={design.preordered} />
                          </button>

                          <AccordionBody open={designOpen}>
                            <div className="space-y-1.5 border-t border-black/[0.05] px-3 py-2.5">
                              {design.colors.map((color) => {
                                const colorOpen = openColors.has(color.key);
                                return (
                                  <div
                                    key={color.key}
                                    className="rounded-lg border border-black/[0.05] bg-secondary/30"
                                  >
                                    {/* Level 3: Colourway (e.g. Maroon & Gold) */}
                                    <button
                                      type="button"
                                      aria-expanded={colorOpen}
                                      onClick={() => toggleSet(setOpenColors, color.key)}
                                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-secondary/60"
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        <ChevronRight
                                          className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${
                                            colorOpen ? "rotate-90 text-maroon" : ""
                                          }`}
                                        />
                                        {color.swatch.length > 0 && (
                                          <Swatch colors={color.swatch} size="size-4 shrink-0" />
                                        )}
                                        <span className="truncate text-xs font-semibold">{color.color}</span>
                                        <span className="shrink-0 text-[11px] text-muted-foreground">
                                          {color.sizes.length} {color.sizes.length === 1 ? "size" : "sizes"}
                                        </span>
                                      </span>
                                      <CountBadges reserved={color.reserved} preordered={color.preordered} />
                                    </button>

                                    <AccordionBody open={colorOpen}>
                                      <div className="flex flex-wrap gap-2 border-t border-black/[0.05] px-3 py-2.5">
                                        {color.sizes.map((sz) => (
                                          <div
                                            key={sz.id}
                                            className="flex items-center gap-2 rounded-lg border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs shadow-[0_1px_1px_rgba(0,0,0,0.02)]"
                                          >
                                            <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold">
                                              {sz.size}
                                            </span>
                                            {sz.reserved > 0 && (
                                              <span className="font-semibold text-maroon">
                                                {sz.reserved} reserved
                                              </span>
                                            )}
                                            {sz.preordered > 0 && (
                                              <span className="font-semibold text-amber-700">
                                                {sz.preordered} pre-order
                                              </span>
                                            )}
                                            <span className="text-[11px] text-muted-foreground">
                                              ({sz.available} avail)
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </AccordionBody>
                                  </div>
                                );
                              })}
                            </div>
                          </AccordionBody>
                        </div>
                      );
                    })}
                  </div>
                </AccordionBody>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">
          No items are currently reserved or pre-ordered. When a customer places an order, reserved quantities appear here until claimed.
        </p>
      )}
    </section>
  );
}
