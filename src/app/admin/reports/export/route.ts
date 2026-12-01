import { db } from "@/lib/supabase/server";
import { manilaDay } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function csvCell(value: string | number | null | undefined) {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request) {
  const supabase = await db();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return new Response("Unauthorized", { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).single();
  if (!profile) return new Response("Forbidden", { status: 403 });

  const url = new URL(request.url);
  const today = manilaDay(new Date());
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  const from = fromParam && DAY.test(fromParam) ? fromParam : today.slice(0, 8) + "01";
  const to = toParam && DAY.test(toParam) ? toParam : today;

  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .neq("status", "cancelled")
    .gte("paid_at", `${from}T00:00:00+08:00`)
    .lte("paid_at", `${to}T23:59:59.999+08:00`)
    .order("paid_at");
  if (error) return new Response("Failed to load report", { status: 500 });

  const orders = (data ?? []) as (Order & { order_items: OrderItem[] })[];
  const header = [
    "Paid date",
    "Order code",
    "Status",
    "Customer",
    "Email",
    "Phone",
    "CIT-U student",
    "Student ID",
    "Payment method",
    "GCash ref",
    "Items",
    "Total (PHP)",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const o of orders) {
    const itemsSummary = o.order_items.map((i) => `${i.product_name} (${i.size}) x${i.qty}`).join("; ");
    lines.push(
      [
        o.paid_at ? manilaDay(new Date(o.paid_at)) : "",
        o.code,
        o.status,
        o.name,
        o.email,
        o.phone,
        o.cit_student ? "Yes" : "No",
        o.student_id ?? "",
        o.payment_method,
        o.gcash_ref ?? "",
        itemsSummary,
        o.total,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wildcats-den-sales-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
