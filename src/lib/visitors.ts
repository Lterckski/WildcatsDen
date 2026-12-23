import "server-only";

export type Ranked = { label: string; visits: number };
export type VisitorStats =
  | { status: "off" }
  | { status: "error"; message: string }
  | {
      status: "ok";
      days: number;
      visits: number;
      pageViews: number;
      daily: { date: string; visits: number }[];
      countries: Ranked[];
      referrers: Ranked[];
      devices: Ranked[];
      pages: Ranked[];
    };

const DAYS = 30; // Cloudflare keeps about 31 days of Web Analytics data
type Row = { count: number; sum: { visits: number }; dimensions: Record<string, string | null> };

// One request for everything; each alias is the same dataset grouped a different way.
const QUERY = `query ($account: String!, $since: Date!, $until: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    byDay: rumPageloadEventsAdaptiveGroups(limit: 100, filter: { date_geq: $since, date_leq: $until }) { count sum { visits } dimensions { date } }
    byCountry: rumPageloadEventsAdaptiveGroups(limit: 500, filter: { date_geq: $since, date_leq: $until }) { count sum { visits } dimensions { countryName } }
    byReferrer: rumPageloadEventsAdaptiveGroups(limit: 500, filter: { date_geq: $since, date_leq: $until }) { count sum { visits } dimensions { refererHost } }
    byDevice: rumPageloadEventsAdaptiveGroups(limit: 50, filter: { date_geq: $since, date_leq: $until }) { count sum { visits } dimensions { deviceType } }
    byPage: rumPageloadEventsAdaptiveGroups(limit: 500, filter: { date_geq: $since, date_leq: $until }) { count sum { visits } dimensions { requestPath } }
  } }
}`;

const manila = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

/** Turns a page address into words staff recognise. */
export function pageName(path: string) {
  if (path === "/" || path === "") return "Home";
  const product = path.match(/^\/products\/([^/]+)/);
  if (product) return product[1].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const named: Record<string, string> = { "/bag": "Bag", "/checkout": "Checkout", "/status": "Check status", "/terms": "Terms", "/privacy": "Privacy", "/returns": "Returns" };
  return named[path] ?? path;
}

/** Groups rows by a label, adds their visits, and keeps the biggest few. */
export function rank(rows: Row[], key: string, label: (v: string) => string, top = 5, by: "visits" | "count" = "visits"): Ranked[] {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const name = label(r.dimensions[key] ?? "");
    totals.set(name, (totals.get(name) ?? 0) + (by === "visits" ? r.sum.visits : r.count));
  }
  return [...totals].map(([l, visits]) => ({ label: l, visits })).filter((x) => x.visits > 0).sort((a, b) => b.visits - a.visits).slice(0, top);
}

export async function getVisitorStats(): Promise<VisitorStats> {
  const account = process.env.CF_ACCOUNT_ID;
  const token = process.env.CF_ANALYTICS_API_TOKEN;
  if (!account || !token) return { status: "off" };
  const now = new Date();
  const since = manila(new Date(now.getTime() - (DAYS - 1) * 864e5));
  const until = manila(now);
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { account, since, until } }),
      next: { revalidate: 600 }, // refresh at most every 10 minutes
      signal: AbortSignal.timeout(8_000),
    });
    const json = await res.json();
    if (json.errors?.length) return { status: "error", message: json.errors.map((e: { message: string }) => e.message).join("; ") };
    const a = json.data?.viewer?.accounts?.[0];
    if (!a) return { status: "error", message: "No data for this Cloudflare account. Check CF_ACCOUNT_ID." };

    const days: Row[] = a.byDay;
    const visitsByDate = new Map(days.map((r) => [r.dimensions.date!, r.sum.visits]));
    const daily = Array.from({ length: DAYS }, (_, i) => {
      const date = manila(new Date(now.getTime() - (DAYS - 1 - i) * 864e5));
      return { date, visits: visitsByDate.get(date) ?? 0 };
    });
    return {
      status: "ok",
      days: DAYS,
      visits: days.reduce((n, r) => n + r.sum.visits, 0),
      pageViews: days.reduce((n, r) => n + r.count, 0),
      daily,
      countries: rank(a.byCountry, "countryName", (v) => v || "Unknown"),
      referrers: rank(a.byReferrer, "refererHost", (v) => (!v || v.includes("wildcatsden") ? "Direct or typed in" : v.replace(/^www\.|^l\.|^m\./, ""))),
      devices: rank(a.byDevice, "deviceType", (v) => (v ? v[0].toUpperCase() + v.slice(1) : "Other"), 4),
      pages: rank(a.byPage, "requestPath", (v) => pageName(v), 5, "count"),
    };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : String(e) };
  }
}
