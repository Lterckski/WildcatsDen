export const peso = (n: number) => "₱" + n.toLocaleString("en-PH");

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });

export const manilaDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Returns 7-day auto-cancel details for open unpaid orders, or null if paid/closed. */
export function autoCancelInfo(
  order: { status: string; paid_at: string | null; created_at: string },
  nowMs = Date.now(),
): { expiresAt: string; label: string; urgent: boolean } | null {
  if ((order.status !== "pending" && order.status !== "ready") || order.paid_at) return null;
  const expiresMs = Date.parse(order.created_at) + SEVEN_DAYS_MS;
  const remainingMs = expiresMs - nowMs;
  const expiresAt = new Date(expiresMs).toISOString();
  if (remainingMs <= 0) return { expiresAt, label: "Due for auto-cancel", urgent: true };
  const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
  if (hours < 24) return { expiresAt, label: `${hours}h left`, urgent: true };
  const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  return { expiresAt, label: `${days}d left`, urgent: days <= 2 };
}

export const PICKUP = "SSG Office, Cebu Institute of Technology – University";

export const statusLabel: Record<string, string> = {
  pending: "Placed",
  ready: "Ready for pickup",
  claimed: "Claimed",
  cancelled: "Cancelled",
};

/** "₱320" or "₱320–₱340" when sizes cost different amounts. */
export const priceRange = (variants: { price: number }[]) => {
  const p = variants.map((v) => v.price);
  if (p.length === 0) return "";
  const lo = Math.min(...p), hi = Math.max(...p);
  return lo === hi ? peso(lo) : `${peso(lo)}–${peso(hi)}`;
};

/** Colourways of one design, in catalog order: one entry per design, holding all its colours. */
export const byDesign = <T extends { slug: string; design?: string }>(products: T[]) => {
  const groups = new Map<string, T[]>();
  for (const p of products) {
    const key = p.design || p.slug;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()];
};

/** Product name with its colour, for the bag and orders. */
export const fullName = (p: { name: string; color?: string }) => (p.color ? `${p.name} — ${p.color}` : p.name);

const FOCUS: Record<string, string> = { "/products/university-maroon-1.webp": "72% 50%" };
/** CSS object-position that keeps the model in frame. */
export const focus = (src: string) => FOCUS[src] ?? "50% 50%";

/** Sizes in shelf order (XS, S, M…). */
export const sortVariants = <T extends { sort: number }>(v: T[]) => [...v].sort((a, b) => a.sort - b.sort);

/** Stock available to order immediately (physical on-hand minus active reservations). */
export const availableStock = (v: { stock: number; reserved?: number }) => Math.max(0, v.stock - (v.reserved ?? 0));

export const LOW_STOCK_THRESHOLD = 5;
