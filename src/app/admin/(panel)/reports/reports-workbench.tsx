"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { manilaDay, peso } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { SalesChart, type DailyPoint } from "./sales-chart";

export type PaidOrder = Order & { order_items: OrderItem[] };

function buildDailySeries(from: string, to: string, byDay: { key: string; qty: number; amount: number }[]): DailyPoint[] {
  const map = new Map(byDay.map((r) => [r.key, r]));
  const start = new Date(`${from}T00:00:00+08:00`);
  const end = new Date(`${to}T00:00:00+08:00`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays < 0 || diffDays > 62) {
    return byDay.length > 0
      ? byDay.map((r) => ({ date: r.key, orders: r.qty, revenue: r.amount }))
      : [{ date: to, orders: 0, revenue: 0 }];
  }
  const out: DailyPoint[] = [];
  for (let i = 0; i <= diffDays; i++) {
    const day = manilaDay(new Date(start.getTime() + i * 24 * 60 * 60 * 1000));
    const hit = map.get(day);
    out.push({ date: day, orders: hit?.qty ?? 0, revenue: hit?.amount ?? 0 });
  }
  return out;
}

function sumBy<K extends string>(keys: K[], rows: { key: K; qty: number; amount: number }[]) {
  return keys.map((k) => ({
    key: k,
    qty: rows.filter((r) => r.key === k).reduce((n, r) => n + r.qty, 0),
    amount: rows.filter((r) => r.key === k).reduce((n, r) => n + r.amount, 0),
  }));
}

function syncReportUrl(from: string, to: string) {
  if (typeof window === "undefined") return;
  window.history.replaceState(
    null,
    "",
    `/admin/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
}

export function ReportsWorkbench({
  allPaidOrders,
  unpaidCount,
  unpaidTotal,
  initialFrom,
  initialTo,
  today,
  sevenDaysAgo,
  monthStart,
}: {
  allPaidOrders: PaidOrder[];
  unpaidCount: number;
  unpaidTotal: number;
  initialFrom: string;
  initialTo: string;
  today: string;
  sevenDaysAgo: string;
  monthStart: string;
}) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);

  const presets = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: sevenDaysAgo, to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "All time", from: "2026-01-01", to: today },
  ];

  const applyRange = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom);
    setTo(nextTo);
    syncReportUrl(nextFrom, nextTo);
  };

  const { orders, revenue, units, students, byProduct, byDay, byMethod, dailySeries } = useMemo(() => {
    const startMs = new Date(`${from}T00:00:00+08:00`).getTime();
    const endMs = new Date(`${to}T23:59:59.999+08:00`).getTime();
    const filtered = allPaidOrders.filter((o) => {
      if (!o.paid_at) return false;
      const ms = new Date(o.paid_at).getTime();
      return ms >= startMs && ms <= endMs;
    });

    const rev = filtered.reduce((n, o) => n + o.total, 0);
    const items = filtered.flatMap((o) => o.order_items);
    const unitCount = items.reduce((n, i) => n + i.qty, 0);
    const productRows = items.map((i) => ({ key: `${i.product_name} · ${i.size}`, qty: i.qty, amount: i.qty * i.price }));
    const prodSummary = sumBy([...new Set(productRows.map((r) => r.key))], productRows).sort((a, b) => b.amount - a.amount);
    const dayRows = filtered.map((o) => ({ key: manilaDay(new Date(o.paid_at!)), qty: 1, amount: o.total }));
    const daySummary = sumBy([...new Set(dayRows.map((r) => r.key))], dayRows);
    const methodRows = filtered.map((o) => ({ key: o.payment_method === "gcash" ? "GCash" : "Cash", qty: 1, amount: o.total }));
    const methodSummary = sumBy(["GCash", "Cash"], methodRows);
    const studentCount = filtered.filter((o) => o.cit_student).length;

    return {
      orders: filtered,
      revenue: rev,
      units: unitCount,
      students: studentCount,
      byProduct: prodSummary,
      byDay: daySummary,
      byMethod: methodSummary,
      dailySeries: buildDailySeries(from, to, daySummary),
    };
  }, [allPaidOrders, from, to]);

  const stat = (label: string, value: string, sub?: string, delay = 0) => (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className="rise card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-3xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Sales reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generated automatically from verified GCash and claimed cash orders (Asia/Manila time).
          </p>
        </div>
        <a
          href={`/admin/reports/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
          className={buttonVariants({
            variant: "outline",
            className: "h-10 gap-2 rounded-xl border-black/[0.08] bg-white px-4 font-medium shadow-2xs",
          })}
        >
          <Download className="size-4" />
          Export CSV
        </a>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-black/[0.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-2 items-end gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
          <label className="text-xs font-medium text-muted-foreground">
            From
            <Input
              type="date"
              value={from}
              onChange={(e) => e.target.value && applyRange(e.target.value, to)}
              className="mt-1 h-9 w-full rounded-xl bg-secondary/40"
            />
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            To
            <Input
              type="date"
              value={to}
              onChange={(e) => e.target.value && applyRange(from, e.target.value)}
              className="mt-1 h-9 w-full rounded-xl bg-secondary/40"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick date ranges">
          {presets.map((p) => {
            const active = from === p.from && to === p.to;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={active}
                onClick={() => applyRange(p.from, p.to)}
                className={`press rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
                  active
                    ? "border-maroon bg-maroon text-white shadow-xs"
                    : "border-black/[0.08] bg-secondary/40 hover:-translate-y-0.5 hover:border-maroon/40 hover:text-maroon"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stat("Collected revenue", peso(revenue), `${orders.length} paid ${orders.length === 1 ? "order" : "orders"}`, 0)}
        {stat("Items sold", String(units), undefined, 50)}
        {stat(
          "CIT-U student orders",
          orders.length ? `${Math.round((students / orders.length) * 100)}%` : "–",
          `${students} of ${orders.length}`,
          100,
        )}
        {stat("Open unpaid orders", peso(unpaidTotal), `${unpaidCount} awaiting payment/pickup`, 150)}
      </div>

      <SalesChart data={dailySeries} />

      <div className="grid gap-6 lg:grid-cols-2">
        <ReportTable title="By product and size" first="Item" second="Qty" rows={byProduct} />
        <div className="space-y-6">
          <ReportTable title="By payment method" first="Method" second="Orders" rows={byMethod} />
          <ReportTable title="By day" first="Date" second="Orders" rows={byDay} />
        </div>
      </div>
    </div>
  );
}

function ReportTable({
  title,
  first,
  second,
  rows,
}: {
  title: string;
  first: string;
  second: string;
  rows: { key: string; qty: number; amount: number }[];
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <h2 className="mb-3 font-bold">{title}</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{first}</TableHead>
            <TableHead className="text-right">{second}</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>
              <TableCell>{r.key}</TableCell>
              <TableCell className="text-right">{r.qty}</TableCell>
              <TableCell className="text-right font-medium">{peso(r.amount)}</TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                No sales in this range.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </section>
  );
}
