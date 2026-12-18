"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { peso, PICKUP } from "@/lib/format";

type Item = { product_name: string; size: string; qty: number; price: number };

/** Draws a branded order card (logo, order ID, items, total, pickup) and downloads it as a PNG. */
export function SaveOrderPng({ code, items, total, placed }: { code: string; items: Item[]; total: number; placed: string }) {
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await document.fonts.ready;
      // Use the same fonts the page loaded (next/font gives them generated family names).
      const family = (cls: string) => {
        const el = document.createElement("span");
        el.className = cls;
        document.body.append(el);
        const f = getComputedStyle(el).fontFamily;
        el.remove();
        return f;
      };
      const display = family("font-display");
      const sans = family("font-sans");
      const logo = await new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = "/logo-gold.png";
      });

      const W = 1080;
      const rowH = 88;
      const H = 1160 + Math.max(0, items.length - 3) * rowH;
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const g = c.getContext("2d")!;

      g.fillStyle = "#5A1A22";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#7B2232";
      g.beginPath();
      g.roundRect(60, 60, W - 120, H - 120, 48);
      g.fill();

      const lw = 300;
      g.drawImage(logo, (W - lw) / 2, 105, lw, (lw * logo.height) / logo.width);

      g.textAlign = "center";
      g.fillStyle = "#FFFFFF";
      g.font = `72px ${display}`;
      g.fillText("ORDER COMPLETE", W / 2, 370);

      g.fillStyle = "#FFD35C";
      g.font = `600 26px ${sans}`;
      g.fillText("YOUR ORDER ID", W / 2, 440);
      g.fillStyle = "#FFFFFF";
      g.font = `800 120px ${sans}`;
      g.letterSpacing = "18px";
      g.fillText(code, W / 2 + 9, 560);
      g.letterSpacing = "0px";

      // Items
      let y = 660;
      g.strokeStyle = "rgba(255,255,255,0.2)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(130, y - 40);
      g.lineTo(W - 130, y - 40);
      g.stroke();
      for (const i of items) {
        g.textAlign = "left";
        g.fillStyle = "#FFFFFF";
        g.font = `600 30px ${sans}`;
        let label = i.product_name;
        while (g.measureText(label).width > W - 460 && label.length > 4) label = label.slice(0, -2).trimEnd() + "…";
        g.fillText(label, 130, y);
        g.fillStyle = "rgba(255,255,255,0.7)";
        g.font = `400 24px ${sans}`;
        g.fillText(`${/size/i.test(i.size) ? i.size : `Size ${i.size}`} · Qty ${i.qty}`, 130, y + 34);
        g.textAlign = "right";
        g.fillStyle = "rgba(255,255,255,0.85)";
        g.font = `600 30px ${sans}`;
        g.fillText(peso(i.price * i.qty), W - 130, y);
        y += rowH;
      }
      g.font = `800 36px ${sans}`;
      g.fillStyle = "#FFD35C";
      g.textAlign = "left";
      g.fillText("Total", 130, y + 10);
      g.textAlign = "right";
      g.fillText(peso(total), W - 130, y + 10);

      g.textAlign = "center";
      g.fillStyle = "rgba(255,255,255,0.75)";
      g.font = `400 24px ${sans}`;
      g.fillText(`Placed ${placed} · Pick up at the ${PICKUP.split(",")[0]}`, W / 2, H - 150);
      g.fillText("Show this order ID when you claim your order.", W / 2, H - 112);

      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `wildcats-den-order-${code}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={save}
      disabled={busy}
      className="press mt-5 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-bold text-maroon-deep hover:bg-white disabled:opacity-60"
    >
      <Download className="size-4" /> {busy ? "Saving…" : "Save as PNG"}
    </button>
  );
}
