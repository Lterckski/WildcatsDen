"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, PackagePlus, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Swatch } from "@/components/swatch";
import { fullName, sortVariants } from "@/lib/format";
import type { Product } from "@/lib/types";
import { recordDeliveredBatch, type FormState } from "../../actions";

const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const reducedMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

type BatchRow = {
  uid: number;
  productId: string;
  qtys: Record<string, number>;
};

export function DeliveredBatchModal({
  products,
  defaultBatchNo,
  defaultDate,
  defaultReceivedBy,
}: {
  products: Product[];
  defaultBatchNo: string;
  defaultDate: string;
  defaultReceivedBy: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const nextUid = useRef(2);

  const [state, action, pending] = useActionState<FormState, FormData>(recordDeliveredBatch, {});
  const [rows, setRows] = useState<BatchRow[]>(() =>
    products[0] ? [{ uid: 1, productId: products[0].id, qtys: {} }] : [],
  );

  const open = () => {
    const dlg = dialogRef.current;
    if (!dlg || dlg.open) return;
    closingRef.current = false;
    dlg.showModal();
    if (reducedMotion()) {
      panelRef.current?.animate({ opacity: [0, 1] }, { duration: 180, easing: EASE });
      backdropRef.current?.animate({ opacity: [0, 1] }, { duration: 180, easing: EASE });
      return;
    }
    backdropRef.current?.animate({ opacity: [0, 1] }, { duration: 240, easing: EASE });
    panelRef.current?.animate(
      { opacity: [0, 1], scale: [0.94, 1], translate: ["0 18px", "0 0"] },
      { duration: 300, easing: EASE },
    );
  };

  const close = async () => {
    const dlg = dialogRef.current;
    if (closingRef.current || !dlg?.open) return;
    closingRef.current = true;
    const dur = reducedMotion() ? 140 : 200;
    const panelAnim = reducedMotion()
      ? panelRef.current?.animate({ opacity: [1, 0] }, { duration: dur, easing: EASE, fill: "forwards" })
      : panelRef.current?.animate(
          { opacity: [1, 0], scale: [1, 0.96], translate: ["0 0", "0 12px"] },
          { duration: dur, easing: EASE, fill: "forwards" },
        );
    backdropRef.current?.animate({ opacity: [1, 0] }, { duration: dur, easing: EASE, fill: "forwards" });
    if (panelAnim) await panelAnim.finished.catch(() => {});
    dlg.close();
    panelRef.current?.getAnimations().forEach((a) => a.cancel());
    backdropRef.current?.getAnimations().forEach((a) => a.cancel());
    closingRef.current = false;
  };

  // Auto-reset quantities & smoothly close shortly after a successful save
  useEffect(() => {
    if (!state.ok) return;
    const t = setTimeout(() => {
      setRows(products[0] ? [{ uid: nextUid.current++, productId: products[0].id, qtys: {} }] : []);
      void close();
    }, 1100);
    return () => clearTimeout(t);
  }, [state.ok, products]);

  const byId = new Map(products.map((p) => [p.id, p]));
  const usedIds = new Set(rows.map((r) => r.productId));

  const addRow = () => {
    const nextProd = products.find((p) => !usedIds.has(p.id)) ?? products[0];
    if (!nextProd) return;
    setRows((prev) => [...prev, { uid: nextUid.current++, productId: nextProd.id, qtys: {} }]);
  };

  const removeRow = (uid: number) => setRows((prev) => prev.filter((r) => r.uid !== uid));

  const changeProduct = (uid: number, productId: string) =>
    setRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, productId, qtys: {} } : r)));

  const setQty = (uid: number, variantId: string, raw: string) => {
    const num = Math.max(0, Math.min(5000, Math.floor(Number(raw) || 0)));
    setRows((prev) =>
      prev.map((r) => (r.uid === uid ? { ...r, qtys: { ...r.qtys, [variantId]: num } } : r)),
    );
  };

  // Flatten non-zero variant quantities into payload
  const payloadItems: { variant_id: string; qty: number }[] = [];
  for (const r of rows) {
    for (const [variant_id, qty] of Object.entries(r.qtys)) {
      if (qty > 0) payloadItems.push({ variant_id, qty });
    }
  }
  const totalUnits = payloadItems.reduce((n, i) => n + i.qty, 0);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={open}
        className="press h-10 gap-2 rounded-xl border-maroon/25 bg-white px-4 font-semibold text-maroon shadow-xs hover:-translate-y-0.5 hover:border-maroon hover:bg-maroon/5"
      >
        <PackagePlus className="size-4" />
        Log delivered batch
      </Button>

      <dialog
        ref={dialogRef}
        aria-label="Log delivered stock batch"
        onCancel={(e) => {
          e.preventDefault();
          void close();
        }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-0 backdrop:bg-transparent"
      >
        <div
          ref={backdropRef}
          onClick={() => void close()}
          className="fixed inset-0 bg-maroon-deep/45 backdrop-blur-[2px]"
        />

        <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-6">
          <div
            ref={panelRef}
            className="relative flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-black/[0.08] bg-[#FBF7F0] shadow-2xl"
          >
            {/* Maroon Editorial Header */}
            <div className="flex items-start justify-between gap-4 bg-maroon-deep px-6 py-5 text-white">
              <div>
                <span className="inline-block rounded-full bg-gold/20 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
                  Bulk Restock
                </span>
                <h2 className="mt-1.5 font-display text-3xl leading-none tracking-tight text-white">
                  LOG DELIVERED BATCH
                </h2>
                <p className="mt-1 text-xs text-white/70">
                  Matches the Delivered Batches tracker — adds all incoming sizes directly to on-hand inventory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void close()}
                aria-label="Close popup"
                className="rounded-full bg-white/10 p-2 text-white/80 transition-all hover:rotate-90 hover:bg-white/20 hover:text-gold"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Form Body */}
            <form action={action} className="flex min-h-0 flex-1 flex-col">
              <input type="hidden" name="items" value={JSON.stringify(payloadItems)} />

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 sm:p-6">
                {/* Batch Metadata (Delivered Batches columns) */}
                <section className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-2xs sm:p-5">
                  <h3 className="mb-3.5 text-xs font-bold tracking-[0.14em] text-maroon uppercase">
                    Batch Information
                  </h3>
                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="batch_no" className="text-xs">Batch No.</Label>
                      <Input
                        id="batch_no"
                        name="batch_no"
                        required
                        defaultValue={defaultBatchNo}
                        placeholder="e.g. 2"
                        className="h-10 rounded-xl bg-secondary/35 font-semibold"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="date_received" className="text-xs">Date Received</Label>
                      <Input
                        id="date_received"
                        name="date_received"
                        type="date"
                        required
                        defaultValue={defaultDate}
                        className="h-10 rounded-xl bg-secondary/35"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="received_by" className="text-xs">Received By</Label>
                      <Input
                        id="received_by"
                        name="received_by"
                        required
                        defaultValue={defaultReceivedBy}
                        placeholder="e.g. Comm. Ilumba"
                        className="h-10 rounded-xl bg-secondary/35"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="status" className="text-xs">Status</Label>
                      <Input
                        id="status"
                        name="status"
                        list="batch-statuses"
                        defaultValue="Received by SSG"
                        className="h-10 rounded-xl bg-secondary/35"
                      />
                      <datalist id="batch-statuses">
                        <option value="Received by SSG" />
                        <option value="Partial Delivery" />
                        <option value="For Inspection" />
                      </datalist>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                      <Label htmlFor="remarks" className="text-xs">Remarks</Label>
                      <Input
                        id="remarks"
                        name="remarks"
                        defaultValue="GOOD"
                        placeholder="e.g. GOOD — all shirts checked, no defects"
                        className="h-10 rounded-xl bg-secondary/35"
                      />
                    </div>
                  </div>
                </section>

                {/* Bulk Quantities by Design & Size */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-bold tracking-[0.14em] text-maroon uppercase">
                      Quantities by Design &amp; Size
                    </h3>
                    <button
                      type="button"
                      onClick={addRow}
                      className="inline-flex items-center gap-1 rounded-full bg-maroon/10 px-3 py-1 text-xs font-semibold text-maroon hover:bg-maroon hover:text-white"
                    >
                      <Plus className="size-3.5" />
                      Add design / colour
                    </button>
                  </div>

                  {rows.map((row) => {
                    const prod = byId.get(row.productId);
                    const variants = prod ? sortVariants(prod.variants) : [];
                    const subtotal = variants.reduce((n, v) => n + (row.qtys[v.id] ?? 0), 0);
                    return (
                      <div
                        key={row.uid}
                        className="animate-in fade-in slide-in-from-top-2 rounded-2xl border border-black/[0.06] bg-white p-4 shadow-2xs duration-200"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            {prod?.swatch && prod.swatch.length > 0 && (
                              <Swatch colors={prod.swatch} size="size-5" />
                            )}
                            <select
                              aria-label="Select design and colour"
                              value={row.productId}
                              onChange={(e) => changeProduct(row.uid, e.target.value)}
                              className="h-9 min-w-0 flex-1 rounded-xl border border-black/[0.09] bg-secondary/35 px-3 text-sm font-semibold focus:border-maroon focus:outline-none"
                            >
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {fullName(p)} ({p.category})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-maroon-deep tabular-nums">
                              Subtotal: +{subtotal}
                            </span>
                            {rows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeRow(row.uid)}
                                aria-label="Remove design row"
                                className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-3.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                          {variants.map((v) => {
                            const val = row.qtys[v.id] ?? 0;
                            const pre = v.preordered ?? 0;
                            return (
                              <label
                                key={v.id}
                                className={`flex flex-col rounded-xl border p-2 text-center transition-colors ${
                                  val > 0
                                    ? "border-maroon/40 bg-maroon/[0.04]"
                                    : "border-black/[0.07] bg-secondary/25"
                                }`}
                              >
                                <span className="text-xs font-bold text-foreground">{v.size}</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={5000}
                                  inputMode="numeric"
                                  placeholder="0"
                                  value={val === 0 ? "" : val}
                                  onChange={(e) => setQty(row.uid, v.id, e.target.value)}
                                  className="mt-1.5 h-8 w-full rounded-lg border border-black/[0.08] bg-white text-center font-mono text-sm font-bold tabular-nums focus:border-maroon focus:outline-none"
                                />
                                <span className="mt-1 text-[10px] text-muted-foreground">
                                  Now: {v.stock}
                                </span>
                                {pre > 0 && (
                                  <span className="mt-0.5 rounded-full bg-gold/45 px-1.5 py-0.25 text-[9px] font-bold text-maroon-deep">
                                    {pre} pre-order
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </section>

                {state.error && (
                  <p
                    key={state.error}
                    role="alert"
                    className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                  >
                    {state.error}
                  </p>
                )}
                {state.ok && (
                  <p
                    key={state.ok}
                    role="status"
                    className="animate-in fade-in slide-in-from-top-1 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-700"
                  >
                    <CheckCircle2 className="size-4 shrink-0" />
                    {state.ok}
                  </p>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] bg-white px-6 py-4">
                <div className="text-sm">
                  <span className="text-muted-foreground">Batch total: </span>
                  <span className="rounded-full bg-gold/40 px-2.5 py-1 font-mono text-sm font-extrabold text-maroon-deep">
                    +{totalUnits} {totalUnits === 1 ? "unit" : "units"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void close()}
                    className="h-10 rounded-xl px-4"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={pending || totalUnits === 0}
                    className="press h-10 rounded-xl px-5 font-bold shadow-xs"
                  >
                    {pending ? "Adding stock…" : `Add +${totalUnits} to stock`}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
