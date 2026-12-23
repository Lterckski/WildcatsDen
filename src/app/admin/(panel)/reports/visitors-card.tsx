import { Globe2, MonitorSmartphone, MousePointerClick, Users } from "lucide-react";
import type { Ranked, VisitorStats } from "@/lib/visitors";

const fmt = (n: number) => n.toLocaleString("en-PH");
const short = (ymd: string) => new Date(`${ymd}T12:00:00+08:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });

function List({ title, icon: Icon, rows, unit }: { title: string; icon: typeof Globe2; rows: Ranked[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.visits));
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5" /> {title}
      </h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No data yet</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.label} className="relative overflow-hidden rounded-lg px-2.5 py-1.5 text-sm">
              <span className="absolute inset-y-0 left-0 bg-maroon/[0.08]" style={{ width: `${(r.visits / max) * 100}%` }} aria-hidden />
              <span className="relative flex justify-between gap-3">
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {fmt(r.visits)} <span className="font-normal text-muted-foreground">{r.visits === 1 ? unit.replace(/s$/, "") : unit}</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Website visitors from Cloudflare Web Analytics, for the Sales reports page. */
export function VisitorsCard({ stats }: { stats: VisitorStats }) {
  return (
    <section className="rise rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">Website visitors</h2>
        <p className="text-xs text-muted-foreground">
          {stats.status === "ok" ? `Last ${stats.days} days · updates every 10 minutes · from Cloudflare` : "From Cloudflare Web Analytics"}
        </p>
      </div>

      {stats.status === "off" && (
        <p className="mt-3 text-sm text-muted-foreground">Not connected yet. Add CF_ACCOUNT_ID and CF_ANALYTICS_API_TOKEN in Netlify, then redeploy.</p>
      )}
      {stats.status === "error" && (
        <p className="mt-3 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">Couldn&apos;t load visitor numbers: {stats.message}</p>
      )}
      {stats.status === "ok" && (
        <>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              ["Visits", fmt(stats.visits)],
              ["Page views", fmt(stats.pageViews)],
              ["Pages per visit", stats.visits ? (stats.pageViews / stats.visits).toFixed(1) : "–"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-secondary/60 p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          {/* Visits per day; hover a bar for its date. */}
          <div className="mt-5 flex h-24 items-end gap-[3px]" role="img" aria-label={`Visits per day over the last ${stats.days} days`}>
            {(() => {
              const max = Math.max(1, ...stats.daily.map((d) => d.visits));
              return stats.daily.map((d) => (
                <div key={d.date} title={`${short(d.date)}: ${fmt(d.visits)} ${d.visits === 1 ? "visit" : "visits"}`} className="flex-1 rounded-t bg-maroon/80 transition-colors hover:bg-maroon" style={{ height: `${Math.max(2, (d.visits / max) * 100)}%` }} />
              ));
            })()}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
            <span>{stats.daily[0] && short(stats.daily[0].date)}</span>
            <span>Today</span>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <List title="Where they came from" icon={MousePointerClick} rows={stats.referrers} unit="visits" />
            <List title="Countries" icon={Globe2} rows={stats.countries} unit="visits" />
            <List title="Devices" icon={MonitorSmartphone} rows={stats.devices} unit="visits" />
            <List title="Most viewed pages" icon={Users} rows={stats.pages} unit="views" />
          </div>
        </>
      )}
    </section>
  );
}
