import { requireStaff } from "@/lib/auth";
import { handlerNames } from "../actions";
import { db } from "@/lib/supabase/server";
import { availableStock, LOW_STOCK_THRESHOLD, manilaDay } from "@/lib/format";
import type { Variant } from "@/lib/types";
import { OrdersWorkbench, TABS, type OrderWithItems, type Tab } from "./orders-workbench";
import { ReservedPreordersBento, type ReservedCategoryGroup } from "./reserved-preorders-bento";

type VariantWithProduct = Variant & {
  products: { name: string; design?: string; color?: string; swatch?: string[]; category: string; active: boolean } | null;
};

export default async function OrdersPage({ searchParams }: PageProps<"/admin">) {
  const me = await requireStaff();
  const sp = await searchParams;
  const tab: Tab = (typeof sp.tab === "string" && sp.tab in TABS ? sp.tab : "verify") as Tab;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const supabase = await db();
  const now = new Date();
  const today = manilaDay(now);

  // Fetch all recent orders + variants in 2 parallel queries so every tab switch & search is instant (0ms).
  const [{ data: orderRows }, { data: variantRows }, names] = await Promise.all([
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("variants").select("*, products(name, design, color, swatch, category, active)"),
    handlerNames(),
  ]);

  const orders = (orderRows ?? []) as OrderWithItems[];
  const variants = ((variantRows ?? []) as unknown as VariantWithProduct[]).filter((v) => v.products?.active);

  let todayRevenue = 0;
  let todayCount = 0;
  for (const o of orders) {
    if (o.status !== "cancelled" && o.paid_at && manilaDay(new Date(o.paid_at)) === today) {
      todayRevenue += o.total;
      todayCount++;
    }
  }

  const totalReserved = variants.reduce((n, v) => n + (v.reserved ?? 0), 0);
  const totalPreordered = variants.reduce((n, v) => n + (v.preordered ?? 0), 0);
  const lowVariants = variants.filter((v) => availableStock(v) <= LOW_STOCK_THRESHOLD);
  const outCount = lowVariants.filter((v) => availableStock(v) === 0).length;

  const reservedItems = variants.filter((v) => (v.reserved ?? 0) > 0 || (v.preordered ?? 0) > 0);
  const categoryMap = new Map<string, ReservedCategoryGroup>();
  for (const v of reservedItems) {
    const prod = v.products;
    const categoryName = prod?.category || "Other";
    const designKey = `${categoryName}::${prod?.design || prod?.name || "product"}`;
    const designName = prod?.name || "Product";
    const colorName = prod?.color?.trim() || "Standard";
    const colorKey = `${designKey}::${colorName}`;
    const res = v.reserved ?? 0;
    const pre = v.preordered ?? 0;

    let cat = categoryMap.get(categoryName);
    if (!cat) {
      cat = { key: categoryName, category: categoryName, reserved: 0, preordered: 0, designs: [] };
      categoryMap.set(categoryName, cat);
    }
    cat.reserved += res;
    cat.preordered += pre;

    let design = cat.designs.find((d) => d.key === designKey);
    if (!design) {
      design = { key: designKey, name: designName, reserved: 0, preordered: 0, colors: [] };
      cat.designs.push(design);
    }
    design.reserved += res;
    design.preordered += pre;

    let color = design.colors.find((c) => c.key === colorKey);
    if (!color) {
      color = { key: colorKey, color: colorName, swatch: prod?.swatch ?? [], reserved: 0, preordered: 0, sizes: [] };
      design.colors.push(color);
    }
    color.reserved += res;
    color.preordered += pre;
    color.sizes.push({
      id: v.id,
      size: v.size,
      sort: v.sort,
      reserved: res,
      preordered: pre,
      available: availableStock(v),
    });
  }

  const reservedTree = [...categoryMap.values()]
    .map((cat) => ({
      ...cat,
      designs: cat.designs
        .map((d) => ({
          ...d,
          colors: d.colors
            .map((c) => ({ ...c, sizes: [...c.sizes].sort((a, b) => a.sort - b.sort) }))
            .sort((a, b) => b.reserved + b.preordered - (a.reserved + a.preordered) || a.color.localeCompare(b.color)),
        }))
        .sort((a, b) => b.reserved + b.preordered - (a.reserved + a.preordered) || a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => b.reserved + b.preordered - (a.reserved + a.preordered) || a.category.localeCompare(b.category));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Dashboard &amp; Orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paid &amp; active orders reserve stock without deducting shelf count until claimed at the SSG Office.
        </p>
      </div>

      <OrdersWorkbench
        orders={orders}
        initialTab={tab}
        initialQuery={q}
        nowMs={now.getTime()}
        todayRevenue={todayRevenue}
        todayCount={todayCount}
        lowCount={lowVariants.length}
        outCount={outCount}
        handoff={{ names, me: me.full_name }}
        reservedBento={
          <ReservedPreordersBento
            categories={reservedTree}
            totalReserved={totalReserved}
            totalPreordered={totalPreordered}
          />
        }
      />
    </div>
  );
}
