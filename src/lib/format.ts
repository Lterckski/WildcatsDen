export const peso = (n: number) => "₱" + n.toLocaleString("en-PH");

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });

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
export const byDesign = <T extends { slug: string; design: string }>(products: T[]) => {
  const groups = new Map<string, T[]>();
  for (const p of products) {
    const key = p.design || p.slug;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()];
};

/** Product name with its colour, for the bag and orders. */
export const fullName = (p: { name: string; color: string }) => (p.color ? `${p.name} — ${p.color}` : p.name);

// shortcut: focal points for wide shoot photos shown in tall frames; move to a products column if staff need to set them.
const FOCUS: Record<string, string> = { "/products/university-maroon-1.webp": "72% 50%" };
/** CSS object-position that keeps the model in frame. */
export const focus = (src: string) => FOCUS[src] ?? "50% 50%";

/** Sizes in shelf order (XS, S, M…). */
export const sortVariants = <T extends { sort: number }>(v: T[]) => [...v].sort((a, b) => a.sort - b.sort);
