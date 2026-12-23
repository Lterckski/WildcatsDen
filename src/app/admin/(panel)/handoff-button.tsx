"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { PackageCheck, UserRound, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { peso } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";

type Kind = "prepared" | "released" | "payment";

// `who` adds the required staff picker; the payment check needs none.
const COPY: Record<Kind, { title: string; who?: string; confirm: string }> = {
  prepared: { title: "Mark ready for pickup", who: "Prepared by", confirm: "Confirm · mark ready" },
  released: { title: "Release & mark claimed", who: "Released by", confirm: "Confirm · release" },
  payment: { title: "Confirm GCash payment", confirm: "Confirm · payment received" },
};

function Confirm({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="h-11 flex-1 rounded-xl font-semibold">
      {pending ? "Saving…" : children}
    </Button>
  );
}

/** Opens a confirm sheet with the order summary (and a staff picker for handoffs), then runs the action. */
export function HandoffButton({
  kind,
  order,
  names = [],
  me = "",
  action,
  className,
  children,
  note,
}: {
  kind: Kind;
  order: Pick<Order, "id" | "code" | "name" | "total"> & { order_items?: OrderItem[] };
  names?: string[];
  me?: string;
  action: (form: FormData) => Promise<void>;
  className?: string;
  children: React.ReactNode;
  note?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [by, setBy] = useState(names.includes(me) ? me : "");
  const copy = COPY[kind];

  return (
    <>
      <Button type="button" size="sm" className={className} onClick={() => dialog.current?.showModal()}>
        {children}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`handoff-${order.id}-${kind}`}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl bg-white p-0 text-left text-foreground shadow-2xl backdrop:bg-maroon-deep/40 backdrop:backdrop-blur-[2px] open:animate-in open:fade-in open:zoom-in-95"
      >
        <form
          action={async (form) => {
            await action(form);
            dialog.current?.close();
          }}
          className="space-y-5 p-6"
        >
          <input type="hidden" name="id" value={order.id} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-maroon/10 text-maroon">
                {kind === "payment" ? <Wallet className="size-5" /> : <PackageCheck className="size-5" />}
              </span>
              <div>
                <h2 id={`handoff-${order.id}-${kind}`} className="text-lg font-extrabold tracking-tight">{copy.title}</h2>
                <p className="text-sm text-muted-foreground">
                  <span className="font-mono font-bold text-maroon">{order.code}</span> · {order.name}
                </p>
              </div>
            </div>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>

          {order.order_items && order.order_items.length > 0 && (
            <ul className="divide-y rounded-xl border text-sm">
              {order.order_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 px-3.5 py-2.5">
                  <span>
                    {i.product_name} · <b>{i.size}</b> × {i.qty}
                  </span>
                  <span className="text-muted-foreground">{peso(i.price * i.qty)}</span>
                </li>
              ))}
              <li className="flex justify-between px-3.5 py-2.5 font-bold">
                <span>Total</span>
                <span>{peso(order.total)}</span>
              </li>
            </ul>
          )}

          {copy.who && (
          <label className="block space-y-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <UserRound className="size-4 text-muted-foreground" /> {copy.who}
            </span>
            <select
              name="by"
              required
              value={by}
              onChange={(e) => setBy(e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <option value="" disabled>Choose a staff member…</option>
              {names.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          )}

          {note && <p className="rounded-xl bg-secondary px-3.5 py-2.5 text-xs text-muted-foreground">{note}</p>}

          <div className="flex gap-3">
            <Button type="button" variant="outline" className="h-11 flex-1 rounded-xl" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Confirm>{copy.confirm}</Confirm>
          </div>
        </form>
      </dialog>
    </>
  );
}
