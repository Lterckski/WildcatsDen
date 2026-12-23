import { notFound } from "next/navigation";
import { adminDb } from "@/lib/supabase/server";
import type { Order, OrderItem } from "@/lib/types";
import { OrderView } from "./order-view";

// referrer: other pages and sites must not see the order link as where a visit came from.
export const metadata = { title: "Your order", robots: { index: false }, referrer: "strict-origin" as const };

// The order id is a random UUID, so the link itself is the shopper's key to this page.
export default async function OrderPage({ params, searchParams }: PageProps<"/orders/[id]">) {
  const { id } = await params;
  const placed = (await searchParams).placed === "1";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await adminDb().from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as Order & { order_items: OrderItem[] };

  return <OrderView o={o} placed={placed} />;
}
