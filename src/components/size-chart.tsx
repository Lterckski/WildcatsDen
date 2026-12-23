"use client";

import { useRef } from "react";
import { Ruler, X } from "lucide-react";

// Wildcats tee measurements (inches, laid flat), from the official size chart.
const SIZES = [
  { size: "XS", width: 18, length: 25 },
  { size: "S", width: 19, length: 26 },
  { size: "M", width: 20, length: 27 },
  { size: "L", width: 21, length: 28 },
  { size: "XL", width: 22, length: 29 },
  { size: "2XL", width: 23, length: 30.5 },
];

const cm = (inches: number) => Math.round(inches * 2.54);
const sameSize = (a: string, b?: string) => a === b || (a === "2XL" && b === "XXL");

/** "Size chart" link that opens the tee measurements, highlighting the size the shopper picked. */
export function SizeChart({ selected, className = "" }: { selected?: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`inline-flex items-center gap-1.5 text-sm font-semibold text-maroon underline-offset-4 hover:underline ${className}`}
      >
        <Ruler className="size-4" /> Size chart
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="size-chart-title"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl bg-white p-0 text-left text-foreground shadow-2xl backdrop:bg-maroon-deep/50 backdrop:backdrop-blur-[2px] open:animate-in open:fade-in open:zoom-in-95"
      >
        <div className="flex items-start justify-between gap-4 bg-maroon-deep px-6 py-5 text-white">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-gold">WILDCATS TEES</p>
            <h2 id="size-chart-title" className="font-display text-4xl tracking-tight">SIZE CHART</h2>
            <p className="mt-1 text-sm text-white/70">Measured with the shirt laid flat.</p>
          </div>
          <button type="button" aria-label="Close size chart" onClick={() => dialog.current?.close()} className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white">
            <X className="size-5" />
          </button>
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-[11rem_1fr] sm:items-center">
          {/* Where each measurement is taken. */}
          <svg viewBox="0 0 200 220" role="img" aria-label="Width is measured across the chest from armpit to armpit. Length is measured from the top of the shoulder to the bottom hem." className="mx-auto w-40 sm:w-full">
            <path d="M70 18 Q100 36 130 18 L178 40 L164 82 L144 74 L144 200 L56 200 L56 74 L36 82 L22 40 Z" fill="#F3EBDD" stroke="#5A1A22" strokeWidth="3" strokeLinejoin="round" />
            <path d="M70 18 Q100 36 130 18" fill="none" stroke="#5A1A22" strokeWidth="3" />
            <g stroke="#7B2232" strokeWidth="2.5" fill="#7B2232">
              <line x1="60" y1="92" x2="140" y2="92" />
              <path d="M60 92 l8 -5 v10 z M140 92 l-8 -5 v10 z" stroke="none" />
              <line x1="158" y1="22" x2="158" y2="198" strokeDasharray="0" />
              <path d="M158 22 l-5 8 h10 z M158 198 l-5 -8 h10 z" stroke="none" />
            </g>
            <text x="100" y="112" textAnchor="middle" fontSize="13" fontWeight="700" fill="#5A1A22">WIDTH</text>
            <text x="186" y="112" textAnchor="middle" fontSize="13" fontWeight="700" fill="#5A1A22" transform="rotate(90 186 112)">LENGTH</text>
          </svg>

          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs tracking-wider text-muted-foreground uppercase">
                <th className="pb-2 font-semibold">Size</th>
                <th className="pb-2 font-semibold">Width</th>
                <th className="pb-2 font-semibold">Length</th>
              </tr>
            </thead>
            <tbody>
              {SIZES.map((s) => {
                const mine = sameSize(s.size, selected);
                return (
                  <tr key={s.size} className={mine ? "bg-gold/40" : "border-t border-black/[0.06]"}>
                    <td className={`py-2.5 pl-2 font-bold ${mine ? "rounded-l-xl text-maroon-deep" : ""}`}>
                      {s.size}
                      {mine && <span className="ml-2 rounded-full bg-maroon px-2 py-0.5 text-[10px] font-semibold tracking-wide text-gold">YOUR PICK</span>}
                    </td>
                    <td className="py-2.5">
                      <b>{s.width}″</b> <span className="text-xs text-muted-foreground">{cm(s.width)} cm</span>
                    </td>
                    <td className={`py-2.5 ${mine ? "rounded-r-xl" : ""}`}>
                      <b>{s.length}″</b> <span className="text-xs text-muted-foreground">{cm(s.length)} cm</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t px-6 py-4 text-xs text-muted-foreground">
          <b className="text-foreground">Width</b> is armpit to armpit across the chest. <b className="text-foreground">Length</b> is from the top of the shoulder to the bottom hem. Tip: lay a tee you like flat and compare.
        </p>
      </dialog>
    </>
  );
}
