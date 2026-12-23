import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { manilaDay } from "@/lib/format";
import { getVisitorStats } from "@/lib/visitors";
import { ReportsWorkbench, type PaidOrder } from "./reports-workbench";
import { VisitorsCard } from "./visitors-card";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireStaff();
  const sp = await searchParams;
  const now = new Date();
  const today = manilaDay(now);
  const sevenDaysAgo = manilaDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
  const monthStart = today.slice(0, 8) + "01";
  const from = typeof sp.from === "string" && DAY.test(sp.from) ? sp.from : monthStart;
  const to = typeof sp.to === "string" && DAY.test(sp.to) ? sp.to : today;
  const supabase = await db();

  // Fetch all paid orders once so switching presets (Today / 7d / Month / All time) or date inputs is instant (0ms).
  const [{ data }, { data: openUnpaid }, visitors] = await Promise.all([
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .neq("status", "cancelled")
      .not("paid_at", "is", null)
      .order("paid_at"),
    supabase
      .from("orders")
      .select("total")
      .in("status", ["pending", "ready"])
      .is("paid_at", null),
    getVisitorStats(),
  ]);

  const allPaidOrders = (data ?? []) as PaidOrder[];
  const unpaidCount = openUnpaid?.length ?? 0;
  const unpaidTotal = (openUnpaid ?? []).reduce((n, o) => n + (o.total as number), 0);

  return (
    <div className="space-y-6">
    <ReportsWorkbench
      allPaidOrders={allPaidOrders}
      unpaidCount={unpaidCount}
      unpaidTotal={unpaidTotal}
      initialFrom={from}
      initialTo={to}
      today={today}
      sevenDaysAgo={sevenDaysAgo}
      monthStart={monthStart}
    />
    <VisitorsCard stats={visitors} />
    </div>
  );
}
