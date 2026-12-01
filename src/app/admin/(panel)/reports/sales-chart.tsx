"use client";

import { useState } from "react";
import { peso } from "@/lib/format";

export type DailyPoint = {
  date: string;
  orders: number;
  revenue: number;
};

function shortDate(isoDay: string) {
  const [, m, d] = isoDay.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[Number(m) - 1] ?? m} ${Number(d)}`;
}

export function SalesChart({ data }: { data: DailyPoint[] }) {
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 240;
  const pad = { top: 20, right: 20, bottom: 34, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const values = data.map((d) => (metric === "revenue" ? d.revenue : d.orders));
  const rawMax = Math.max(0, ...values);
  const maxVal = rawMax === 0 ? (metric === "revenue" ? 1000 : 5) : Math.ceil(rawMax * 1.15);
  const hasAnySales = data.some((d) => d.revenue > 0 || d.orders > 0);

  const xFor = (i: number) =>
    data.length <= 1 ? pad.left + plotW / 2 : pad.left + (i / (data.length - 1)) * plotW;
  const yFor = (val: number) => pad.top + plotH - (val / maxVal) * plotH;

  const points = data.map((d, i) => ({
    ...d,
    x: xFor(i),
    y: yFor(metric === "revenue" ? d.revenue : d.orders),
  }));

  // Smooth monotone-ish cubic path
  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${pad.top + plotH} L ${points[0].x} ${pad.top + plotH} Z`
      : "";

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    value: Math.round(maxVal * t),
    y: pad.top + plotH - plotH * t,
  }));

  // Show up to ~6 evenly spaced x-axis labels
  const labelStep = Math.max(1, Math.ceil(data.length / 6));
  const active = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <section className="card-hover rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold">Sales trend</h2>
          <p className="text-xs text-muted-foreground">
            {active ? (
              <span className="font-semibold text-maroon">
                {shortDate(active.date)} · {peso(active.revenue)} · {active.orders} {active.orders === 1 ? "order" : "orders"}
              </span>
            ) : hasAnySales ? (
              "Hover or tap any day to inspect revenue and order count."
            ) : (
              "No paid sales recorded in this date range yet."
            )}
          </p>
        </div>
        <div className="flex rounded-full border border-black/[0.08] bg-secondary/50 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMetric("revenue")}
            className={`rounded-full px-3 py-1 transition-all ${metric === "revenue" ? "bg-maroon text-white shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
          >
            Revenue (₱)
          </button>
          <button
            type="button"
            onClick={() => setMetric("orders")}
            className={`rounded-full px-3 py-1 transition-all ${metric === "orders" ? "bg-maroon text-white shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
          >
            Orders
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-60 w-full min-w-[480px]"
          role="img"
          aria-label={`Daily ${metric} line chart`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="wdSalesFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7B2232" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#7B2232" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines + Y labels */}
          {ticks.map((t) => (
            <g key={t.y}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={t.y}
                y2={t.y}
                stroke="currentColor"
                className="text-black/[0.06]"
                strokeDasharray={t.value === 0 ? undefined : "4 4"}
              />
              <text
                x={pad.left - 10}
                y={t.y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {metric === "revenue" ? peso(t.value) : t.value}
              </text>
            </g>
          ))}

          {/* Area + Line */}
          {points.length > 1 && <path d={areaPath} fill="url(#wdSalesFill)" />}
          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#7B2232"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Hover vertical guide */}
          {active && (
            <line
              x1={active.x}
              x2={active.x}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="#7B2232"
              strokeOpacity="0.3"
              strokeDasharray="3 3"
            />
          )}

          {/* Data points & interactive hover hit areas */}
          {points.map((p, i) => {
            const isHovered = hoverIdx === i;
            const colW = data.length <= 1 ? plotW : plotW / (data.length - 1);
            return (
              <g key={p.date}>
                {(isHovered || points.length <= 16 || p.revenue > 0) && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 5.5 : 3.2}
                    fill={isHovered ? "#FFD35C" : "#7B2232"}
                    stroke={isHovered ? "#7B2232" : "#FFFFFF"}
                    strokeWidth="2"
                  />
                )}
                {(i % labelStep === 0 || i === points.length - 1) && (
                  <text
                    x={p.x}
                    y={height - 10}
                    textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
                    className="fill-muted-foreground text-[11px]"
                  >
                    {shortDate(p.date)}
                  </text>
                )}
                <rect
                  x={Math.max(pad.left, p.x - colW / 2)}
                  y={pad.top}
                  width={Math.max(18, colW)}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                  onTouchStart={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
