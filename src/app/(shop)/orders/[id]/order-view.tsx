import { CheckCircle2 } from "lucide-react";
import { dateTime, peso, PICKUP, statusLabel } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { ClearBag } from "./clear-bag";
import { SaveOrderPng } from "./save-order-png";

/** The customer's order page. `placed` is true right after checkout. */
export function OrderView({ o, placed }: { o: Order & { order_items: OrderItem[] }; placed: boolean }) {
  const steps = [
    { label: "Order placed", at: o.created_at },
    ...(o.payment_method === "gcash" ? [{ label: "GCash payment verified", at: o.paid_at }] : []),
    { label: "Ready for pickup", at: o.ready_at },
    { label: "Claimed", at: o.claimed_at },
  ];

  return (
    <div className="rise mx-auto max-w-2xl px-4 py-12">
      {placed && <ClearBag />}
      {placed ? (
        <div className="mb-8 animate-in fade-in zoom-in-95 rounded-3xl bg-maroon p-7 text-center text-white duration-500">
          <CheckCircle2 className="pop mx-auto size-12 text-gold" />
          <h1 className="mt-3 font-display text-5xl tracking-tight">ORDER COMPLETE</h1>
          <p className="mt-5 text-sm font-semibold tracking-[0.2em] text-gold">YOUR ORDER ID</p>
          <p className="mt-1 font-mono text-5xl font-extrabold tracking-[0.2em]">{o.code}</p>
          <p className="mx-auto mt-4 max-w-sm text-sm text-white/80">
            Save this ID. Use <b className="text-white">Check status</b> at the top of the page anytime to see your order. We also sent the details to {o.email}.
          </p>
          <SaveOrderPng code={o.code} items={o.order_items} total={o.total} placed={dateTime(o.created_at)} />
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Order ID</p>
          <h1 className="font-mono text-4xl font-extrabold tracking-[0.15em]">{o.code}</h1>
        </>
      )}
      <p className="mt-2 inline-block rounded-full bg-gold px-3.5 py-1 text-sm font-bold text-maroon-deep">{statusLabel[o.status]}</p>

      {o.status === "cancelled" ? (
        <p className="mt-6 text-sm">This order was cancelled{o.cancel_reason ? `: ${o.cancel_reason}` : ""}.</p>
      ) : (
        <ol className="mt-8 space-y-4 border-l-2 border-border pl-6">
          {steps.map((s, i) => (
            <li key={s.label} className="rise relative" style={{ animationDelay: `${100 + i * 100}ms` }}>
              <span className={`absolute top-1 -left-[31px] size-3 rounded-full ${s.at ? "bg-maroon" : "border-2 border-border bg-white"}`} />
              <p className={`text-sm font-semibold ${s.at ? "" : "text-muted-foreground"}`}>{s.label}</p>
              {s.at && <p className="text-xs text-muted-foreground">{dateTime(s.at)}</p>}
            </li>
          ))}
        </ol>
      )}

      <ul className="mt-10 divide-y border-y text-sm">
        {o.order_items.map((i) => (
          <li key={i.id} className="flex justify-between py-3">
            <span>
              {i.product_name} ({i.size}) × {i.qty}
              {i.is_preorder && (
                <span className="ml-2 rounded-full bg-gold/40 px-2 py-0.5 text-[11px] font-bold text-maroon-deep">
                  Advance Pre-order
                </span>
              )}
            </span>
            <span>{peso(i.price * i.qty)}</span>
          </li>
        ))}
        <li className="flex justify-between py-3 text-base font-bold"><span>Total</span><span>{peso(o.total)}</span></li>
      </ul>

      <div className="mt-8 space-y-2 rounded-2xl bg-secondary p-5 text-sm">
        <p><b>Pickup:</b> {PICKUP}</p>
        <p>
          <b>Payment:</b>{" "}
          {o.payment_method === "gcash"
            ? o.paid_at ? "GCash, verified" : "GCash, waiting for staff to verify your receipt"
            : o.paid_at ? "Cash, paid" : `Cash on pickup (${peso(o.total)})`}
        </p>
        {!o.paid_at && o.status !== "cancelled" && (
          <p className="text-muted-foreground">Unpaid orders not claimed within 7 days of ordering are cancelled.</p>
        )}
      </div>
    </div>
  );
}
