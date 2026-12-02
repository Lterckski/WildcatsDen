import Link from "next/link";
import { AlertCircle, BookmarkCheck, CheckCircle2, Package, Wallet } from "lucide-react";
import { SubmitButton } from "@/components/confirm-button";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { autoCancelInfo, availableStock, dateTime, fullName, LOW_STOCK_THRESHOLD, manilaDay, peso, statusLabel } from "@/lib/format";
import type { Order, OrderItem, Variant } from "@/lib/types";
import { markClaimed, markReady } from "../actions";

const TABS = {
  verify: "GCash to verify",
  prepare: "To prepare",
  ready: "Ready for pickup",
  claimed: "Claimed",
  cancelled: "Cancelled",
  all: "All",
} as const;
type Tab = keyof typeof TABS;

type VariantWithProduct = Variant & { products: { name: string; color?: string; active: boolean } | null };

function OrderQuickAction({ o, compact = false }: { o: Order; compact?: boolean }) {
  const needsVerify = o.status === "pending" && o.payment_method === "gcash" && !o.paid_at;
  const canMarkReady = o.status === "pending" && (o.payment_method === "cash" || Boolean(o.paid_at));
  const canClaim = o.status === "ready";
  const btnCls = compact ? "h-8 rounded-lg px-3 text-xs font-semibold" : "h-9 w-full rounded-xl px-4 text-xs font-semibold";

  if (needsVerify) {
    return (
      <Link
        href={`/admin/orders/${o.id}`}
        className={buttonVariants({ variant: "outline", size: "sm", className: `${btnCls} border-maroon/30 text-maroon hover:bg-maroon hover:text-white` })}
      >
        Review receipt →
      </Link>
    );
  }
  if (canMarkReady) {
    return (
      <form action={markReady} className={compact ? "inline-block" : "w-full"}>
        <input type="hidden" name="id" value={o.id} />
        <SubmitButton
          size="sm"
          confirm={`Mark order ${o.code} (${o.name}) as Ready for pickup?`}
          className={btnCls}
        >
          Mark ready
        </SubmitButton>
      </form>
    );
  }
  if (canClaim) {
    return (
      <form action={markClaimed} className={compact ? "inline-block" : "w-full"}>
        <input type="hidden" name="id" value={o.id} />
        <SubmitButton
          size="sm"
          confirm={
            o.paid_at
              ? `Release ${o.code} (${o.name}) from reserved, deduct shelf stock, and mark Claimed?`
              : `Collected ${peso(o.total)} cash for ${o.code}? This releases reserved stock and deducts shelf inventory.`
          }
          className={`${btnCls} bg-emerald-700 hover:bg-emerald-800`}
        >
          {o.paid_at ? "Release & claim" : "Cash paid · claim"}
        </SubmitButton>
      </form>
    );
  }
  return (
    <Link
      href={`/admin/orders/${o.id}`}
      className={buttonVariants({ variant: "ghost", size: "sm", className: `${btnCls} text-muted-foreground hover:text-foreground` })}
    >
      Details
    </Link>
  );
}

export default async function OrdersPage({ searchParams }: PageProps<"/admin">) {
  await requireStaff();
  const sp = await searchParams;
  const tab: Tab = (typeof sp.tab === "string" && sp.tab in TABS ? sp.tab : "verify") as Tab;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const supabase = await db();
  const now = new Date();
  const today = manilaDay(now);

  let query = supabase
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: tab !== "claimed" && tab !== "cancelled" && tab !== "all" })
    .limit(200);
  if (tab === "verify") query = query.eq("status", "pending").eq("payment_method", "gcash").is("paid_at", null);
  if (tab === "prepare") query = query.eq("status", "pending").or("payment_method.eq.cash,paid_at.not.is.null");
  if (tab === "ready" || tab === "claimed" || tab === "cancelled") query = query.eq("status", tab);
  if (q) {
    const safe = q.replace(/[,()%]/g, "");
    query = query.or(
      `code.ilike.%${safe}%,name.ilike.%${safe}%,gcash_ref.ilike.%${safe}%,student_id.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`,
    );
  }

  // Collapsed from 9 queries down to 3 parallel queries for fast tab & page switching.
  const [{ data: orderRows }, { data: orderStats }, { data: variantRows }] = await Promise.all([
    query,
    supabase.from("orders").select("status, payment_method, paid_at, total"),
    supabase.from("variants").select("*, products(name, color, active)"),
  ]);

  const orders = (orderRows ?? []) as (Order & { order_items?: OrderItem[] })[];
  const stats = (orderStats ?? []) as Pick<Order, "status" | "payment_method" | "paid_at" | "total">[];
  const variants = ((variantRows ?? []) as unknown as VariantWithProduct[]).filter((v) => v.products?.active);

  const counts: Record<Tab, number> = { verify: 0, prepare: 0, ready: 0, claimed: 0, cancelled: 0, all: stats.length };
  let todayRevenue = 0;
  let todayCount = 0;
  for (const s of stats) {
    if (s.status === "pending" && s.payment_method === "gcash" && !s.paid_at) counts.verify++;
    else if (s.status === "pending") counts.prepare++;
    else if (s.status === "ready") counts.ready++;
    else if (s.status === "claimed") counts.claimed++;
    else if (s.status === "cancelled") counts.cancelled++;

    if (s.status !== "cancelled" && s.paid_at && manilaDay(new Date(s.paid_at)) === today) {
      todayRevenue += s.total;
      todayCount++;
    }
  }

  const needsAction = counts.verify + counts.prepare;
  const totalReserved = variants.reduce((n, v) => n + (v.reserved ?? 0), 0);
  const totalPreordered = variants.reduce((n, v) => n + (v.preordered ?? 0), 0);
  const lowVariants = variants.filter((v) => availableStock(v) <= LOW_STOCK_THRESHOLD);
  const outCount = lowVariants.filter((v) => availableStock(v) === 0).length;
  const reservedItems = variants
    .filter((v) => (v.reserved ?? 0) > 0 || (v.preordered ?? 0) > 0)
    .sort((a, b) => (b.reserved ?? 0) + (b.preordered ?? 0) - ((a.reserved ?? 0) + (a.preordered ?? 0)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Dashboard &amp; Orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paid &amp; active orders reserve stock without deducting shelf count until claimed at the SSG Office.
        </p>
      </div>

      {/* Top Bento Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Link
          href={counts.verify > 0 ? "/admin?tab=verify" : "/admin?tab=prepare"}
          style={{ animationDelay: "0ms" }}
          className="group rise card-hover press rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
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
        </Link>

        <Link
          href="/admin?tab=ready"
          style={{ animationDelay: "50ms" }}
          className="group rise card-hover press rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Ready for pickup</p>
            <span className="flex size-8 items-center justify-center rounded-xl bg-gold/25 text-maroon-deep transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
              <CheckCircle2 className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight">{counts.ready}</p>
          <p className="mt-1 text-xs text-muted-foreground">Waiting at SSG Office</p>
        </Link>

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
            <span className={`flex size-8 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6 ${outCount > 0 ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-700"}`}>
              <Package className="size-4" />
            </span>
          </div>
          <p className={`mt-2 text-3xl font-extrabold tracking-tight ${outCount > 0 ? "text-destructive" : lowVariants.length > 0 ? "text-amber-700" : ""}`}>
            {lowVariants.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {outCount > 0 ? `${outCount} at 0 available (pre-order)` : lowVariants.length > 0 ? "5 or fewer available" : "All sizes well stocked"}
          </p>
        </Link>
      </div>

      {/* Reserved & Pre-orders Bento */}
      <section style={{ animationDelay: "180ms" }} className="rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-maroon/10 text-maroon">
              <BookmarkCheck className="size-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold">Reserved &amp; Advance Pre-orders</h2>
              <p className="text-xs text-muted-foreground">
                Held for active orders — overall shelf stock deducts only when staff release &amp; mark an order claimed.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-maroon/10 px-3 py-1 text-xs font-semibold text-maroon">
              {totalReserved} reserved
            </span>
            <span className="rounded-full bg-gold/35 px-3 py-1 text-xs font-semibold text-maroon-deep">
              {totalPreordered} advance pre-orders
            </span>
            <Link
              href="/admin/products"
              className="rounded-full border border-black/[0.08] px-3 py-1 text-xs font-medium text-muted-foreground hover:border-foreground hover:text-foreground"
            >
              Manage inventory →
            </Link>
          </div>
        </div>

        {reservedItems.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {reservedItems.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-2 rounded-xl border border-black/[0.06] bg-secondary/50 px-3 py-1.5 text-xs"
              >
                <span className="font-semibold">
                  {v.products ? fullName({ name: v.products.name, color: v.products.color }) : "Product"}
                </span>
                <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold">{v.size}</span>
                {(v.reserved ?? 0) > 0 && (
                  <span className="font-semibold text-maroon">{v.reserved} reserved</span>
                )}
                {(v.preordered ?? 0) > 0 && (
                  <span className="font-semibold text-amber-700">{v.preordered} pre-order</span>
                )}
                <span className="text-muted-foreground">({availableStock(v)} avail)</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            No items are currently reserved or pre-ordered. When a customer places an order, reserved quantities appear here until claimed.
          </p>
        )}
      </section>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap gap-1.5">
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <Link
              key={t}
              href={`/admin?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`press flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all duration-200 ${
                t === tab
                  ? "border-maroon bg-maroon text-white shadow-xs"
                  : "border-black/[0.07] bg-white text-foreground/80 hover:-translate-y-0.5 hover:border-maroon/40 hover:text-maroon hover:shadow-xs"
              }`}
            >
              <span>{TABS[t]}</span>
              <span
                className={`rounded-full px-1.5 py-0.25 text-xs font-semibold ${
                  t === tab ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground"
                }`}
              >
                {counts[t]}
              </span>
            </Link>
          ))}
        </nav>
        <form className="flex w-full items-center gap-2 lg:w-auto">
          <input type="hidden" name="tab" value="all" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search name, code, GCash ref, phone…"
            className="h-10 w-full rounded-xl border-black/[0.08] bg-white lg:w-80"
          />
          {q && (
            <Link href="/admin" className="shrink-0 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Clear
            </Link>
          )}
        </form>
      </div>

      {/* Mobile Order Cards */}
      <div className="space-y-3 md:hidden">
        {orders.map((o) => {
          const expiry = autoCancelInfo(o, now.getTime());
          const hasPreorder = o.order_items?.some((i) => i.is_preorder);
          return (
            <div
              key={o.id}
              className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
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

                {/* Ordered shirts & sizes */}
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
                  <OrderQuickAction o={o} />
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
        {orders.length === 0 && (
          <div className="rounded-2xl border border-black/[0.06] bg-white py-12 text-center text-sm text-muted-foreground">
            No orders in this queue.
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
            {orders.map((o) => {
              const expiry = autoCancelInfo(o, now.getTime());
              const hasPreorder = o.order_items?.some((i) => i.is_preorder);
              return (
                <TableRow key={o.id} className="hover:bg-secondary/30">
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
                      <OrderQuickAction o={o} compact />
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
            {orders.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                  No orders in this queue.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
