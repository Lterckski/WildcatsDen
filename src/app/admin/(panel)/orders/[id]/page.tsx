import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/confirm-button";
import { requireStaff } from "@/lib/auth";
import { adminDb, db } from "@/lib/supabase/server";
import { autoCancelInfo, dateTime, peso, statusLabel } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { cancelOrder, handlerNames, markClaimed, markReady, stepBackOrder, verifyPayment } from "../../../actions";
import { StepBackButton } from "./step-back-button";
import { HandoffButton } from "../../handoff-button";

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const me = await requireStaff();
  const { id } = await params;
  const names = await handlerNames();
  const { data } = await (await db()).from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as Order & { order_items: OrderItem[] };
  const isExternalReceipt = Boolean(o.receipt_path && /^https?:\/\//i.test(o.receipt_path));
  const receipt =
    o.receipt_path && !isExternalReceipt
      ? (await adminDb().storage.from("receipts").createSignedUrl(o.receipt_path, 600)).data?.signedUrl
      : null;
  const open = o.status === "pending" || o.status === "ready";
  const { data: reverts } = await (await db()).from("order_reverts").select("*").eq("order_id", o.id).order("created_at");
  // The one step an admin can undo, matching step_back_order in migration 0007.
  const stepBack =
    me.role !== "admin"
      ? null
      : o.status === "claimed"
        ? { from: "Claimed", to: "Ready for pickup", effect: "The items go back on the shelf count and are reserved for this order again." + (o.payment_method === "cash" ? " The cash payment is undone too." : ""), redo: "Releasing it again sends the claimed email again." }
        : o.status === "ready"
          ? { from: "Ready for pickup", to: "To prepare", effect: "The order goes back to the To prepare list. Stock stays reserved.", redo: "Marking it ready again sends the ready-for-pickup email again." }
          : o.status === "pending" && o.payment_method === "gcash" && o.paid_at
            ? { from: "Payment confirmed", to: "GCash to verify", effect: "The payment is no longer counted in sales until it is confirmed again.", redo: "Confirming the payment again sends the payment email again." }
            : null;
  const expiry = autoCancelInfo(o);
  const hasPreorder = o.order_items.some((i) => i.is_preorder);

  const steps =
    o.payment_method === "gcash"
      ? [
          { label: "Placed & reserved", at: o.created_at },
          { label: "Payment confirmed", at: o.paid_at },
          { label: "Ready for pickup", at: o.ready_at, by: o.prepared_by && `Prepared by ${o.prepared_by}` },
          { label: "Claimed & stock deducted", at: o.claimed_at, by: o.released_by && `Released by ${o.released_by}` },
        ]
      : [
          { label: "Placed & reserved", at: o.created_at },
          { label: "Ready for pickup", at: o.ready_at, by: o.prepared_by && `Prepared by ${o.prepared_by}` },
          { label: "Paid, claimed & deducted", at: o.claimed_at ?? o.paid_at, by: o.released_by && `Released by ${o.released_by}` },
        ];

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href="/admin" className="text-muted-foreground hover:text-foreground hover:underline">← Back to orders</Link>
        <Link href={`/orders/${o.id}`} target="_blank" className="font-medium text-maroon underline-offset-4 hover:underline">
          Customer order page ↗
        </Link>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-mono text-3xl font-extrabold tracking-widest">{o.code}</h1>
            {hasPreorder && (
              <span className="rounded-full bg-gold/40 px-3 py-1 text-xs font-bold text-maroon-deep">
                Advance Pre-order
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Placed {dateTime(o.created_at)}</p>
        </div>
        <span className="rounded-full bg-gold px-4 py-1.5 text-sm font-bold text-maroon-deep shadow-2xs">
          {statusLabel[o.status]}
        </span>
      </div>

      {/* Order Lifecycle Bento */}
      <section className="rounded-2xl border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <h2 className="mb-4 text-sm font-bold">Order &amp; stock lifecycle</h2>
        {o.status === "cancelled" ? (
          <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Cancelled {o.cancelled_at && dateTime(o.cancelled_at)}
            {o.cancel_reason ? ` · ${o.cancel_reason}` : ""} — reservation released back to available stock.
          </p>
        ) : (
          <ol className={`grid gap-3 ${steps.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
            {steps.map((s) => (
              <li
                key={s.label}
                className={`rounded-xl border p-3.5 ${
                  s.at
                    ? "border-maroon/25 bg-maroon/[0.04]"
                    : "border-black/[0.06] bg-secondary/40 text-muted-foreground"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${s.at ? "bg-maroon" : "bg-black/20"}`} />
                  <p className="text-xs font-bold">{s.label}</p>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{s.at ? dateTime(s.at) : "Pending"}</p>
                {"by" in s && s.by && <p className="mt-0.5 text-xs font-semibold text-maroon">{s.by}</p>}
              </li>
            ))}
          </ol>
        )}

        <div className="mt-4 space-y-1.5 border-t border-black/[0.06] pt-3.5 text-xs text-muted-foreground">
          <p>
            {open
              ? hasPreorder
                ? "Advance pre-order: tracked in pre-orders until stock arrives and is claimed at the SSG Office."
                : "Stock is currently held in Reserved. Overall shelf quantity will deduct when staff release & mark this order claimed."
              : o.status === "claimed"
                ? "Released from Reserved and deducted from overall shelf stock upon pickup."
                : "Reservation released — no stock was deducted."}
          </p>
          {open && (
            <p className={expiry?.urgent ? "font-semibold text-destructive" : ""}>
              {expiry
                ? `Unpaid — auto-cancels ${dateTime(expiry.expiresAt)} (${expiry.label}) if unclaimed.`
                : "Payment verified — protected from the 7-day auto-cancel."}
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card-hover space-y-1.5 rounded-2xl border border-black/[0.06] bg-white p-6 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="mb-2 font-bold">Customer</h2>
          <p className="font-medium">{o.name}</p>
          <p><a href={`mailto:${o.email}`} className="underline underline-offset-4">{o.email}</a></p>
          <p><a href={`tel:${o.phone}`} className="underline underline-offset-4">{o.phone}</a></p>
          <p className="pt-1 text-muted-foreground">
            {o.cit_student ? `CIT-U student${o.student_id ? ` · ID ${o.student_id}` : ""}` : "Not a current CIT-U student"}
          </p>
        </section>
        <section className="card-hover space-y-1.5 rounded-2xl border border-black/[0.06] bg-white p-6 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="mb-2 font-bold">Payment</h2>
          <p className="font-medium">{o.payment_method === "gcash" ? "GCash" : "Cash on pickup"} · {peso(o.total)}</p>
          {o.gcash_ref && <p>Reference: <span className="font-mono font-semibold">{o.gcash_ref}</span></p>}
          <p className={o.paid_at ? "font-medium text-emerald-700" : "text-muted-foreground"}>
            {o.paid_at ? `Paid · ${dateTime(o.paid_at)}` : "Not paid yet"}
          </p>
          {receipt && (
            <a href={receipt} target="_blank" rel="noreferrer" className="mt-3 block overflow-hidden rounded-xl border border-black/[0.08]">
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed link */}
              <img src={receipt} alt="GCash receipt" className="max-h-80 w-full bg-secondary/40 object-contain" />
            </a>
          )}
          {isExternalReceipt && o.receipt_path && (
            <a
              href={o.receipt_path}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-black/[0.08] bg-secondary/50 px-3.5 py-2 text-xs font-semibold text-maroon hover:border-maroon hover:bg-white"
            >
              Open Google Drive receipt ↗
            </a>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-black/[0.06] bg-white p-6 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <h2 className="mb-3 font-bold">Items</h2>
        <ul className="divide-y divide-black/[0.06]">
          {o.order_items.map((i) => (
            <li key={i.id} className="flex items-center justify-between py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{i.product_name}</span>
                <span className="rounded-lg bg-secondary px-2 py-0.5 font-mono text-xs font-bold">{i.size}</span>
                <span className="text-muted-foreground">× {i.qty}</span>
                {i.is_preorder && (
                  <span className="rounded-full bg-gold/40 px-2 py-0.5 text-[11px] font-semibold text-maroon-deep">
                    Pre-order
                  </span>
                )}
              </div>
              <span className="font-semibold">{peso(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
      </section>

      {reverts && reverts.length > 0 && (
        <section className="rounded-2xl border border-black/[0.06] bg-white p-6 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="mb-3 font-bold">Moved back</h2>
          <ul className="space-y-2.5">
            {reverts.map((r) => (
              <li key={r.id}>
                <p className="font-medium">
                  {r.from_step} → {r.to_step}
                </p>
                <p className="text-muted-foreground">
                  {r.by_name} · {dateTime(r.created_at)} · “{r.reason}”
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stepBack && !open && (
        <div>
          <StepBackButton id={o.id} code={o.code} {...stepBack} action={stepBackOrder} />
        </div>
      )}

      {open && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
          {o.payment_method === "gcash" && !o.paid_at && (
            <HandoffButton
              kind="payment"
              order={o}
              action={verifyPayment}
              className="h-11 w-full rounded-xl px-5 font-semibold sm:w-auto"
              note={`Only confirm if the receipt shows ${peso(o.total)} received with reference ${o.gcash_ref ?? "(none given)"}.`}
            >
              Confirm GCash payment
            </HandoffButton>
          )}
          {o.status === "pending" && (o.payment_method === "cash" || o.paid_at) && (
            <HandoffButton kind="prepared" order={o} names={names} me={me.full_name} action={markReady} className="h-11 w-full rounded-xl px-5 font-semibold sm:w-auto" note="The customer gets a ready-for-pickup email.">
              Mark ready &amp; email customer
            </HandoffButton>
          )}
          {o.status === "ready" && (
            <HandoffButton
              kind="released"
              order={o}
              names={names}
              me={me.full_name}
              action={markClaimed}
              className="h-11 w-full rounded-xl px-5 font-semibold sm:w-auto"
              note={o.paid_at ? "Releases the reserved stock and deducts it from the shelf count." : `Collect ${peso(o.total)} in cash first. This releases the reserved stock and deducts it from the shelf count.`}
            >
              {o.paid_at ? "Release reserved & mark claimed" : "Cash received · release & mark claimed"}
            </HandoffButton>
          )}
          <form action={cancelOrder} className="w-full sm:w-auto">
            <input type="hidden" name="id" value={o.id} />
            <SubmitButton variant="destructive" confirm="Cancel this order and release its reserved stock?" className="h-11 w-full rounded-xl px-5 font-semibold sm:w-auto">
              Cancel order
            </SubmitButton>
          </form>
          {stepBack && <StepBackButton id={o.id} code={o.code} {...stepBack} action={stepBackOrder} className="sm:ml-auto" />}
        </div>
      )}
    </div>
  );
}
