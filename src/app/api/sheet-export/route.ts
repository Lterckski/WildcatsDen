import { createHash, timingSafeEqual } from "node:crypto";
import { adminDb, supabaseReady } from "@/lib/supabase/server";
import { availableStock, dateTime, statusLabel } from "@/lib/format";
import type { Order, OrderItem, Variant } from "@/lib/types";

export const dynamic = "force-dynamic";

// Read-only feed for the Google Sheet tracker (scripts/sheet-sync.gs pulls it every minute).
// The website stays the source of truth; the sheet is a live copy.
const hash = (s: string) => createHash("sha256").update(s).digest();
const authorized = (req: Request) => {
  const token = process.env.SHEET_SYNC_TOKEN;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return Boolean(token && token.length >= 24 && timingSafeEqual(hash(given), hash(token)));
};

const when = (iso: string | null | undefined) => (iso ? dateTime(iso) : "");

export async function GET(req: Request) {
  if (!authorized(req)) return new Response("Not found", { status: 404 });
  if (!supabaseReady) return Response.json({ error: "not configured" }, { status: 503 });
  const supabase = adminDb();
  const [{ data: orders, error: oErr }, { data: variants, error: vErr }] = await Promise.all([
    supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(5000),
    supabase.from("variants").select("*, products(name, color, category, active)").order("sort"),
  ]);
  if (oErr || vErr) return Response.json({ error: (oErr ?? vErr)!.message }, { status: 500 });

  const orderRows = [
    ["Order ID", "Placed", "Name", "Email", "Phone", "CIT-U student", "Student ID", "Items", "Pre-order", "Total (₱)", "Payment", "GCash ref", "Status", "Paid", "Ready", "Prepared by", "Claimed", "Released by", "Cancelled", "Cancel reason"],
    ...((orders ?? []) as (Order & { order_items: (OrderItem & { is_preorder?: boolean })[] })[]).map((o) => [
      o.code,
      when(o.created_at),
      o.name,
      o.email,
      o.phone,
      o.cit_student ? "Yes" : "No",
      o.student_id ?? "",
      o.order_items.map((i) => `${i.product_name} (${i.size}) × ${i.qty}`).join("\n"),
      o.order_items.some((i) => i.is_preorder) ? "Yes" : "",
      o.total,
      o.payment_method === "gcash" ? "GCash" : "Cash",
      o.gcash_ref ?? "",
      statusLabel[o.status] ?? o.status,
      when(o.paid_at),
      when(o.ready_at),
      o.prepared_by ?? "",
      when(o.claimed_at),
      o.released_by ?? "",
      when(o.cancelled_at),
      o.cancel_reason ?? "",
    ]),
  ];

  type Row = Variant & { reserved?: number; preordered?: number; products: { name: string; color: string; category: string; active: boolean } | null };
  const stockRows = [
    ["Category", "Product", "Colour", "Size", "On shelf", "Reserved", "Available", "Pre-ordered", "Shown in store"],
    ...((variants ?? []) as unknown as Row[])
      .filter((v) => v.products)
      .sort((a, b) => `${a.products!.category}${a.products!.name}${a.products!.color}`.localeCompare(`${b.products!.category}${b.products!.name}${b.products!.color}`) || a.sort - b.sort)
      .map((v) => [v.products!.category, v.products!.name, v.products!.color, v.size, v.stock, v.reserved ?? 0, availableStock(v), v.preordered ?? 0, v.products!.active ? "Yes" : "No"]),
  ];

  return Response.json(
    { updated: dateTime(new Date().toISOString()), orders: orderRows, stock: stockRows },
    { headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } },
  );
}
