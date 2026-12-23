"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowDownWideNarrow, ArrowUpNarrowWide, CheckCircle2, Package, Search, Wallet, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { autoCancelInfo, dateTime, peso, statusLabel } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { markClaimed, markReady } from "../actions";
import { HandoffButton } from "./handoff-button";

export const TABS = {
  verify: "GCash to verify",
  prepare: "To prepare",
  ready: "Ready for pickup",
  claimed: "Claimed",
  cancelled: "Cancelled",
  all: "All",
} as const;
export type Tab = keyof typeof TABS;
export type OrderWithItems = Order & { order_items?: OrderItem[] };

function matchesTab(o: Order, tab: Tab): boolean {
  if (tab === "all") return true;
  if (tab === "verify") return o.status === "pending" && o.payment_method === "gcash" && !o.paid_at;
  if (tab === "prepare") return o.status === "pending" && (o.payment_method === "cash" || Boolean(o.paid_at));
  return o.status === tab;
}

function matchesQuery(o: OrderWithItems, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (
    o.code.toLowerCase().includes(needle) ||
    o.name.toLowerCase().includes(needle) ||
    (o.gcash_ref && o.gcash_ref.toLowerCase().includes(needle)) ||
    (o.student_id && o.student_id.toLowerCase().includes(needle)) ||
    o.email.toLowerCase().includes(needle) ||
    o.phone.toLowerCase().includes(needle)
  ) {
    return true;
  }
  return Boolean(
    o.order_items?.some(
      (it) => it.product_name.toLowerCase().includes(needle) || it.size.toLowerCase().includes(needle),
    ),
  );
}

function syncUrl(nextTab: Tab, nextQuery: string) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams();
  if (nextTab !== "verify") params.set("tab", nextTab);
  if (nextQuery.trim()) params.set("q", nextQuery.trim());
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `/admin?${qs}` : "/admin");
}

type Handoff = { names: string[]; me: string };

function OrderQuickAction({ o, compact = false, handoff }: { o: OrderWithItems; compact?: boolean; handoff: Handoff }) {
  const needsVerify = o.status === "pending" && o.payment_method === "gcash" && !o.paid_at;
  const canMarkReady = o.status === "pending" && (o.payment_method === "cash" || Boolean(o.paid_at));
  const canClaim = o.status === "ready";
  const btnCls = compact ? "h-8 rounded-lg px-3 text-xs font-semibold" : "h-9 w-full rounded-xl px-4 text-xs font-semibold";

  if (needsVerify) {
    return (
      <Link
        href={`/admin/orders/${o.id}`}
        className={buttonVariants({
          variant: "outline",
          size: "sm",
          className: `${btnCls} border-maroon/30 text-maroon hover:bg-maroon hover:text-white`,
        })}
      >
        Review receipt →
      </Link>
    );
  }
  if (canMarkReady) {
    return (
      <span className={compact ? "inline-block" : "block w-full [&>button]:w-full"}>
        <HandoffButton kind="prepared" order={o} {...handoff} action={markReady} className={btnCls} note="The customer gets a ready-for-pickup email.">
          Mark ready
        </HandoffButton>
      </span>
    );
  }
  if (canClaim) {
    return (
      <span className={compact ? "inline-block" : "block w-full [&>button]:w-full"}>
        <HandoffButton
          kind="released"
          order={o}
          {...handoff}
          action={markClaimed}
          className={`${btnCls} bg-emerald-700 hover:bg-emerald-800`}
          note={o.paid_at ? "Releases the reserved stock and deducts it from the shelf count." : `Collect ${peso(o.total)} in cash first. This releases the reserved stock and deducts it from the shelf count.`}
        >
          {o.paid_at ? "Release & claim" : "Cash paid · claim"}
        </HandoffButton>
      </span>
    );
  }
  return (
    <Link
      href={`/admin/orders/${o.id}`}
      className={buttonVariants({
        variant: "ghost",
        size: "sm",
        className: `${btnCls} text-muted-foreground hover:text-foreground`,
      })}
    >
      Details
    </Link>
  );
}

export function OrdersWorkbench({
  orders,
  initialTab,
  initialQuery,
  nowMs,
  todayRevenue,
  todayCount,
  lowCount,
  outCount,
  reservedBento,
  handoff,
}: {
  orders: OrderWithItems[];
  initialTab: Tab;
  initialQuery: string;
  nowMs: number;
  todayRevenue: number;
  todayCount: number;
  lowCount: number;
  outCount: number;
  reservedBento: React.ReactNode;
  handoff: Handoff;
}) {
  const router = useRouter();
  // Clicking anywhere on an order opens it, except on its own buttons, links and the handoff window.
  const openOrder = (id: string) => (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a, button, dialog, select, input, label")) return;
    if (window.getSelection()?.toString()) return;
    router.push(`/admin/orders/${id}`);
  };
  const [tab, setTab] = useState<Tab>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const ordersAnchorRef = useRef<HTMLDivElement>(null);

  const counts = useMemo<Record<Tab, number>>(() => {
    const c: Record<Tab, number> = { verify: 0, prepare: 0, ready: 0, claimed: 0, cancelled: 0, all: orders.length };
    for (const o of orders) {
      if (o.status === "pending" && o.payment_method === "gcash" && !o.paid_at) c.verify++;
      else if (o.status === "pending") c.prepare++;
      else if (o.status === "ready") c.ready++;
      else if (o.status === "claimed") c.claimed++;
      else if (o.status === "cancelled") c.cancelled++;
    }
    return c;
  }, [orders]);

  // Queues default to oldest first (serve in order), history tabs to newest first, until staff pick a sort.
  const [sort, setSort] = useState<"newest" | "oldest" | null>(null);
  const asc = sort ? sort === "oldest" : tab !== "claimed" && tab !== "cancelled" && tab !== "all";
  const filtered = useMemo(() => {
    const q = query.trim();
    return orders
      .filter((o) => matchesTab(o, tab) && matchesQuery(o, q))
      .sort((a, b) => (asc ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at)));
  }, [orders, tab, query, asc]);

  const selectTab = (next: Tab, scroll = false) => {
    setTab(next);
    syncUrl(next, query);
    if (scroll) {
      ordersAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleQueryChange = (val: string) => {
    const nextTab = val.trim() && !query.trim() ? "all" : tab;
    setQuery(val);
    if (nextTab !== tab) setTab(nextTab);
    syncUrl(nextTab, val);
  };

  const clearQuery = () => {
    setQuery("");
    syncUrl(tab, "");
  };

  const needsAction = counts.verify + counts.prepare;

  return (
    <>
      {/* Top Bento Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => selectTab(counts.verify > 0 ? "verify" : "prepare", true)}
          style={{ animationDelay: "0ms" }}
          className="group rise card-hover press rounded-2xl border border-black/[0.06] bg-white p-5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Needs attention</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-maroon/10 text-maroon transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <AlertCircle className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-maroon">{needsAction}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {counts.verify} GCash · {counts.prepare} to prepare
          </p>
        </button>

        <button
          type="button"
          onClick={() => selectTab("ready", true)}
          style={{ animationDelay: "50ms" }}
          className="group rise card-hover press rounded-2xl border border-black/[0.06] bg-white p-5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Ready for pickup</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-gold/25 text-maroon-deep transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
              <CheckCircle2 className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight">{counts.ready}</p>
          <p className="mt-1 text-xs text-muted-foreground">Waiting at SSG Office</p>
        </button>

        <Link
          href="/admin/reports"
          style={{ animationDelay: "100ms" }}
          className="group rise card-hover press rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Today&apos;s sales</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <Wallet className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight">{peso(todayRevenue)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {todayCount} paid {todayCount === 1 ? "order" : "orders"}
          </p>
        </Link>

        <Link
          href="/admin/products"
          style={{ animationDelay: "150ms" }}
          className="group rise card-hover press rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Low stock sizes</p>
            <span
              className={`flex size-8 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6 ${
                outCount > 0 ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-700"
              }`}
            >
              <Package className="size-4" />
            </span>
          </div>
          <p
            className={`mt-2 text-3xl font-extrabold tracking-tight ${
              outCount > 0 ? "text-destructive" : lowCount > 0 ? "text-amber-700" : ""
            }`}
          >
            {lowCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {outCount > 0 ? `${outCount} at 0 available (pre-order)` : lowCount > 0 ? "5 or fewer available" : "All sizes well stocked"}
          </p>
        </Link>
      </div>

      {/* Reserved & Pre-orders Bento */}
      {reservedBento}

      {/* Filter & Instant Search Bar */}
      <div ref={ordersAnchorRef} className="flex scroll-mt-6 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap gap-1.5" role="tablist" aria-label="Order queues">
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              onClick={() => selectTab(t)}
              className={`press flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all duration-150 ${
                t === tab
                  ? "border-maroon bg-maroon text-white shadow-xs"
                  : "border-black/[0.07] bg-white text-foreground/80 hover:-translate-y-0.5 hover:border-maroon/40 hover:text-maroon hover:shadow-xs"
              }`}
            >
              <span>{TABS[t]}</span>
              <span
                className={`rounded-full px-1.5 py-0.25 text-xs font-semibold tabular-nums ${
                  t === tab ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground"
                }`}
              >
                {counts[t]}
              </span>
            </button>
          ))}
        </nav>

        <div className="flex w-full gap-2 lg:w-auto">
        <button
          type="button"
          onClick={() => setSort(asc ? "newest" : "oldest")}
          aria-label={`Sorted by date placed, ${asc ? "oldest" : "newest"} first. Switch to ${asc ? "newest" : "oldest"} first.`}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 text-sm font-medium hover:border-maroon/30 hover:text-maroon"
        >
          {asc ? <ArrowUpNarrowWide className="size-4" /> : <ArrowDownWideNarrow className="size-4" />}
          {asc ? "Oldest first" : "Newest first"}
        </button>
        <div className="relative flex w-full items-center lg:w-80">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search name, code, GCash ref, shirt…"
            aria-label="Search orders"
            className="h-10 w-full rounded-xl border-black/[0.08] bg-white pr-9 pl-9"
          />
          {query && (
            <button
              type="button"
              onClick={clearQuery}
              aria-label="Clear search"
              className="absolute right-2.5 flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        </div>
      </div>

      {/* Mobile Order Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((o) => {
          const expiry = autoCancelInfo(o, nowMs);
          const hasPreorder = o.order_items?.some((i) => i.is_preorder);
          return (
            <div
              key={o.id}
              onClick={openOrder(o.id)}
              className="cursor-pointer rounded-2xl border border-black/[0.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-maroon/20"
            >
              <Link href={`/admin/orders/${o.id}`} className="block">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-maroon">{o.code}</span>
                    {hasPreorder && (
                      <span className="rounded-full bg-gold/40 px-2 py-0.5 text-[10px] font-bold text-maroon-deep">
                        Pre-order
                      </span>
                    )}
                  </div>
                  <span className="text-base font-extrabold">{peso(o.total)}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold">{o.name}</p>

                {o.order_items && o.order_items.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {o.order_items.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center gap-1.5 text-xs text-foreground/90">
                        <span className="font-medium">{item.product_name}</span>
                        <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold">
                          {item.size}
                        </span>
                        {item.qty > 1 && <span className="text-muted-foreground">× {item.qty}</span>}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium">{statusLabel[o.status]}</span>
                  <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-muted-foreground">
                    {o.payment_method === "gcash" ? "GCash" : "Cash"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      o.paid_at ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {o.paid_at ? "Paid" : "Unpaid"}
                  </span>
                  {expiry && (
                    <span
                      className={`rounded-full border px-2 py-0.5 font-medium ${
                        expiry.urgent ? "border-destructive/40 bg-destructive/5 text-destructive" : "border-border text-muted-foreground"
                      }`}
                    >
                      {expiry.label}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">{dateTime(o.created_at)}</p>
              </Link>

              <div className="mt-3 flex items-center gap-2 border-t border-black/[0.05] pt-3">
                <div className="flex-1">
                  <OrderQuickAction o={o} handoff={handoff} />
                </div>
                <Link
                  href={`/admin/orders/${o.id}`}
                  className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 rounded-xl px-3 text-xs" })}
                >
                  Details
                </Link>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-black/[0.06] bg-white py-12 text-center text-sm text-muted-foreground">
            {query.trim() ? `No orders matching "${query.trim()}".` : "No orders in this queue."}
          </div>
        )}
      </div>

      {/* Desktop Orders Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/40 hover:bg-secondary/40">
              <TableHead className="pl-5">Code</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Placed</TableHead>
              <TableHead className="pr-5 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((o) => {
              const expiry = autoCancelInfo(o, nowMs);
              const hasPreorder = o.order_items?.some((i) => i.is_preorder);
              return (
                <TableRow key={o.id} onClick={openOrder(o.id)} className="cursor-pointer hover:bg-secondary/30">
                  <TableCell className="pl-5 align-top">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-bold text-maroon underline-offset-4 hover:underline">
                      {o.code}
                    </Link>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {hasPreorder && (
                        <span className="rounded-full bg-gold/40 px-2 py-0.5 text-[10px] font-bold text-maroon-deep">
                          Pre-order
                        </span>
                      )}
                      {expiry && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            expiry.urgent ? "border-destructive/40 bg-destructive/5 text-destructive" : "border-border text-muted-foreground"
                          }`}
                        >
                          {expiry.label}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    <Link href={`/admin/orders/${o.id}`} className="font-medium hover:text-maroon hover:underline">
                      {o.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{o.cit_student ? "CIT-U student" : "Non-student"}</p>
                  </TableCell>
                  <TableCell className="align-top">
                    <ul className="space-y-1">
                      {(o.order_items ?? []).map((item) => (
                        <li key={item.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-medium text-foreground">{item.product_name}</span>
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold text-maroon-deep">
                            {item.size}
                          </span>
                          {item.qty > 1 && <span className="text-muted-foreground">× {item.qty}</span>}
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell className="align-top whitespace-nowrap">
                    <span className="text-sm">{o.payment_method === "gcash" ? "GCash" : "Cash"}</span>{" "}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        o.paid_at ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {o.paid_at ? "Paid" : "Unpaid"}
                    </span>
                    <p className="mt-1 text-[11px] text-muted-foreground">{statusLabel[o.status]}</p>
                  </TableCell>
                  <TableCell className="align-top text-right font-semibold whitespace-nowrap">{peso(o.total)}</TableCell>
                  <TableCell className="align-top text-xs text-muted-foreground whitespace-nowrap">{dateTime(o.created_at)}</TableCell>
                  <TableCell className="pr-5 align-top text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <OrderQuickAction o={o} compact handoff={handoff} />
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        View
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                  {query.trim() ? `No orders matching "${query.trim()}".` : "No orders in this queue."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
