"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCart } from "@/components/cart";
import { compressInput } from "@/lib/compress";
import { peso, PICKUP } from "@/lib/format";
import { placeOrder, type CheckoutState } from "../actions";

const GCASH_NUMBER = process.env.NEXT_PUBLIC_GCASH_NUMBER || "0993 186 9164";
const GCASH_NAME = process.env.NEXT_PUBLIC_GCASH_NAME || "Charleez Danielle Diloy";
const GCASH_QR = process.env.NEXT_PUBLIC_GCASH_QR || "/gcash-qr.png";

export default function CheckoutPage() {
  const { items, total } = useCart();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrder, {});
  const v = state.values ?? {};
  const [payment, setPayment] = useState(v.payment || "gcash");
  const [student, setStudent] = useState(v.cit_student || "");
  const [copied, setCopied] = useState(false);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(GCASH_NUMBER.replace(/\s+/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  if (items.length === 0)
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-extrabold">Your bag is empty</h1>
        <Link href="/" className={buttonVariants({ className: "mt-6 h-11 px-8 font-bold" })}>CONTINUE SHOPPING</Link>
      </div>
    );

  const choice = "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors hover:border-foreground/40 has-checked:border-maroon has-checked:bg-maroon/5";

  return (
    <form action={action} className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1fr_340px] md:px-8">
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(items.map((i) => ({ variant_id: i.variantId, qty: i.qty, preorder: Boolean(i.preorder) })))}
      />
      <div className="rise space-y-10">
        <h1 className="font-display text-5xl tracking-tight text-maroon-deep">CHECKOUT</h1>

        <section className="space-y-4">
          <h2 className="text-lg font-bold">1. Your details</h2>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" name="name" required autoComplete="name" defaultValue={v.name} className="h-11" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={v.email} className="h-11" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Mobile number</Label>
              <Input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="0917 123 4567" defaultValue={v.phone} className="h-11" />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Are you a current CIT-U student?</legend>
            <div className="grid grid-cols-2 gap-3">
              {["yes", "no"].map((x) => (
                <label key={x} className={choice}>
                  <input type="radio" name="cit_student" value={x} required checked={student === x} onChange={() => setStudent(x)} className="mt-1 accent-maroon" />
                  <span className="text-sm font-medium">{x === "yes" ? "Yes" : "No"}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Anyone can order. This just helps us know our buyers.</p>
          </fieldset>
          {student === "yes" && (
            <div className="animate-in fade-in slide-in-from-top-2 space-y-2 duration-300">
              <Label htmlFor="student_id">Student ID (optional)</Label>
              <Input id="student_id" name="student_id" defaultValue={v.student_id} className="h-11" />
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold">2. Pickup</h2>
          <p className="rounded-2xl border p-4 text-sm">
            <b>{PICKUP}</b>
            <br />
            We&apos;ll email you when your order is ready. Bring your order code.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold">3. Payment</h2>
          <label className={choice}>
            <input type="radio" name="payment" value="gcash" checked={payment === "gcash"} onChange={() => setPayment("gcash")} className="mt-1 accent-maroon" />
            <span>
              <span className="block text-sm font-semibold">GCash</span>
              <span className="text-xs text-muted-foreground">Send the total, then upload your receipt. Staff verify it before pickup.</span>
            </span>
          </label>
          <label className={choice}>
            <input type="radio" name="payment" value="cash" checked={payment === "cash"} onChange={() => setPayment("cash")} className="mt-1 accent-maroon" />
            <span>
              <span className="block text-sm font-semibold">Cash on pickup</span>
              <span className="text-xs text-muted-foreground">Pay at the SSG Office. Orders not claimed within 7 days are cancelled and the stock is released.</span>
            </span>
          </label>

          {payment === "gcash" && (
            <div className="animate-in fade-in slide-in-from-top-2 space-y-5 rounded-2xl border border-black/[0.06] bg-secondary p-5 duration-300">
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                {GCASH_QR && (
                  <div className="flex shrink-0 flex-col items-center gap-2">
                    <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white p-2.5 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element -- the QR comes from settings, any URL */}
                      <img src={GCASH_QR} alt="GCash QR code" className="size-44 object-contain sm:size-48" />
                    </div>
                    <a
                      href={GCASH_QR}
                      download="wildcats-den-gcash-qr.png"
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-maroon shadow-2xs ring-1 ring-black/[0.08] hover:bg-maroon hover:text-white"
                    >
                      <Download className="size-3.5" />
                      Save QR
                    </a>
                  </div>
                )}
                <div className="space-y-1.5 text-center text-sm sm:text-left">
                  <p className="text-xs font-semibold tracking-wider text-maroon uppercase">Scan QR or send via GCash</p>
                  <p>
                    Send <b className="text-xl text-maroon">{peso(total)}</b> to
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 sm:justify-start">
                    <p className="font-mono text-xl font-extrabold tracking-wide text-foreground">{GCASH_NUMBER}</p>
                    <button
                      type="button"
                      onClick={copyNumber}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs ring-1 ring-black/[0.08] hover:border-maroon hover:text-maroon"
                    >
                      {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="font-medium text-muted-foreground">{GCASH_NAME}</p>
                  <p className="pt-1 text-xs text-muted-foreground">
                    After sending, enter the GCash reference number and attach your receipt screenshot below.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="gcash_ref">GCash reference number</Label>
                <Input id="gcash_ref" name="gcash_ref" required inputMode="numeric" defaultValue={v.gcash_ref} className="h-11 bg-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="receipt">Receipt screenshot</Label>
                <Input
                  id="receipt"
                  name="receipt"
                  type="file"
                  accept="image/*"
                  required
                  className="h-auto bg-white py-2"
                  onChange={(e) => compressInput(e.currentTarget, 1400)}
                />
              </div>
            </div>
          )}
        </section>
      </div>

      <aside className="rise h-fit rounded-2xl bg-secondary p-6 md:sticky md:top-24 md:mt-14" style={{ animationDelay: "100ms" }}>
        <h2 className="font-extrabold">ORDER SUMMARY</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {items.map((i) => (
            <li key={i.variantId} className="flex justify-between gap-2">
              <span>
                {i.name} ({i.size}) × {i.qty}
                {i.preorder && (
                  <span className="ml-1.5 rounded-full bg-gold/40 px-2 py-0.5 text-[10px] font-bold text-maroon-deep">
                    Pre-order
                  </span>
                )}
              </span>
              <span>{peso(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t pt-4 text-lg font-bold"><span>Total</span><span>{peso(total)}</span></div>
        <label className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-maroon" />
          <span>
            I agree to the <Link href="/terms" target="_blank" className="font-semibold text-maroon underline">Terms</Link> and{" "}
            <Link href="/returns" target="_blank" className="font-semibold text-maroon underline">Pickup &amp; Returns policy</Link>, and consent to
            Wildcats Den processing my details as described in the{" "}
            <Link href="/privacy" target="_blank" className="font-semibold text-maroon underline">Privacy Policy</Link>.
          </span>
        </label>
        {state.error && <p key={state.error} role="alert" className="mt-4 animate-in fade-in slide-in-from-top-1 text-sm font-medium text-destructive">{state.error}</p>}
        <Button type="submit" disabled={pending} className="mt-6 h-12 w-full rounded-full font-bold tracking-wide hover:shadow-md">
          {pending ? "PLACING ORDER…" : "PLACE ORDER"}
        </Button>
      </aside>
    </form>
  );
}
