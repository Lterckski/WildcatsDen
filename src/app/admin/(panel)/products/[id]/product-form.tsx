"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { compressAll } from "@/lib/compress";
import type { Product } from "@/lib/types";
import { saveProduct, type FormState } from "../../../actions";

// New products start with the tee sizes and current prices (₱320 up to L, ₱340 for XL and up).
const NEW_ROWS = ["XS", "S", "M", "L", "XL", "2XL"].map((size, i) => ({ size, price: i < 4 ? 320 : 340, stock: 0 }));
type Row = { id?: string; size: string; price: number; stock: number };

export function ProductForm({ product, saved }: { product: Product | null; saved: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProduct, saved ? { ok: "Saved." } : {});
  const [rows, setRows] = useState<Row[]>(
    product?.variants.map((v) => ({ id: v.id, size: v.size, price: v.price, stock: v.stock })) ?? NEW_ROWS,
  );
  const [images, setImages] = useState(product?.images ?? []);
  const [removed, setRemoved] = useState<string[]>([]);
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <form action={action} className="space-y-6 rounded-2xl border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <input type="hidden" name="variants" value={JSON.stringify(rows)} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <input type="hidden" name="removed_images" value={JSON.stringify(removed)} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required defaultValue={product?.name} className="h-10 rounded-xl" />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="category">Category</Label>
          <Input id="category" name="category" list="categories" required defaultValue={product?.category ?? "Tees"} className="h-10 rounded-xl" />
          <datalist id="categories"><option value="Tees" /><option value="Bags" /><option value="Accessories" /></datalist>
        </div>
        <div className="space-y-2">
          <Label htmlFor="design">Design group</Label>
          <Input id="design" name="design" placeholder="e.g. cit-university" defaultValue={product?.design ?? ""} className="h-10 rounded-xl" />
          <p className="text-xs text-muted-foreground">Colours of the same design share this so the store shows them as one card.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="color">Colour name</Label>
          <Input id="color" name="color" placeholder="e.g. Maroon & Gold" defaultValue={product?.color ?? ""} className="h-10 rounded-xl" />
        </div>
        <div className="flex items-center gap-6 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="color" name="swatch_garment" defaultValue={product?.swatch?.[0] ?? "#4a1219"} className="size-9 cursor-pointer rounded-full" />
            Garment colour
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="color" name="swatch_print" defaultValue={product?.swatch?.[1] ?? "#f2b705"} className="size-9 cursor-pointer rounded-full" />
            Print colour
          </label>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="slug">Link name</Label>
          <Input id="slug" name="slug" placeholder="made from the name if left empty" defaultValue={product?.slug} className="h-10 rounded-xl" />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={3} defaultValue={product?.description} className="rounded-xl" />
        </div>
        <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="size-4 rounded accent-maroon" />
          Show in store
        </label>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-bold">Sizes, prices and on-hand stock</legend>
        <div className="flex gap-2 text-xs text-muted-foreground"><span className="w-32">Size</span><span className="w-24">Price (₱)</span><span className="w-24">On hand</span></div>
        {rows.map((r, i) => (
          <div key={r.id ?? `new-${i}`} className="flex animate-in fade-in slide-in-from-left-2 items-center gap-2 duration-300">
            <Input aria-label="Size" value={r.size} onChange={(e) => set(i, { size: e.target.value })} className="h-9 w-32 rounded-xl" />
            <Input aria-label={`Price for ${r.size}`} type="number" min={1} value={r.price} onChange={(e) => set(i, { price: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className="h-9 w-24 rounded-xl" />
            <Input aria-label={`Stock for ${r.size}`} type="number" min={0} value={r.stock} onChange={(e) => set(i, { stock: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className="h-9 w-24 rounded-xl" />
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove size ${r.size}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="rounded-xl">
              <X />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => setRows([...rows, { size: "", price: rows.at(-1)?.price ?? 0, stock: 0 }])} className="rounded-xl">
          Add size
        </Button>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-bold">Photos &amp; design files</legend>
        <div className="flex flex-wrap gap-3">
          {images.map((src, i) => (
            <div key={src} className="relative h-32 w-24 animate-in fade-in zoom-in-95 overflow-hidden rounded-xl border border-black/[0.08] bg-secondary duration-300">
              <Image src={src} alt="" fill sizes="96px" className="object-cover" />
              {i === 0 && <span className="absolute bottom-1 left-1 rounded-md bg-maroon px-1.5 py-0.5 text-[10px] font-semibold text-white">Main</span>}
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => { setImages(images.filter((x) => x !== src)); setRemoved([...removed, src]); }}
                className="absolute top-1 right-1 rounded-lg bg-white/95 p-1 shadow-xs hover:text-destructive"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
        <Input name="photos" type="file" accept="image/*" multiple className="h-auto rounded-xl py-2" onChange={(e) => compressAll(e.currentTarget, 1400)} />
        <p className="text-xs text-muted-foreground">Photos are compressed automatically. The first photo is shown as the thumbnail and main card image.</p>
      </fieldset>

      {state.error && <p key={state.error} role="alert" className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">{state.error}</p>}
      {state.ok && <p role="status" className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700">{state.ok}</p>}
      <Button type="submit" disabled={pending} className="h-10 rounded-xl px-6 font-semibold shadow-xs">
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
