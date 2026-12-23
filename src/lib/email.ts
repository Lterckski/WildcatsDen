import "server-only";
import { adminDb } from "./supabase/server";
import { dateTime, peso } from "./format";
import type { Order, OrderItem } from "./types";

// Links in emails. Falls back to the live address so a missing setting can't send customers to localhost.
const site = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://wildcatsden.netlify.app" : "http://localhost:3000")).replace(/\/$/, "");

const esc = (s: string | null | undefined) => (s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Sent by a Google Apps Script web app on the SSG Gmail (scripts/order-email.gs), so the account needs no app
// password. EMAIL_SCRIPT_URL is its /exec address; EMAIL_SCRIPT_TOKEN is the shared secret it checks.
async function send(to: string | string[], subject: string, body: string) { // body: a full email from layout()
  const url = process.env.EMAIL_SCRIPT_URL;
  const token = process.env.EMAIL_SCRIPT_TOKEN;
  if (!url || !token) {
    console.warn(`EMAIL_SCRIPT_URL / EMAIL_SCRIPT_TOKEN not set; skipped email "${subject}"`);
    return;
  }
  const html = body;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain" }, // Apps Script reads the raw body; avoids a CORS preflight.
      body: JSON.stringify({ token, to: Array.isArray(to) ? to.join(",") : to, subject, html }),
      signal: AbortSignal.timeout(10_000), // a slow Google must not hold up checkout
    });
    const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !out.ok) throw new Error(out.error ?? `HTTP ${res.status}`);
  } catch (e) {
    // An email failure (including Gmail's daily limit) must never undo an order or a status change, so it is only logged.
    console.error(`Email "${subject}" failed:`, e instanceof Error ? e.message : e);
  }
}

// ---------- Layout ----------
// Email apps ignore most modern CSS, so this is tables and inline styles only, in the order page's look.
const C = { maroon: "#7B2232", deep: "#5A1A22", gold: "#FFD35C", cream: "#F8F4EE", line: "#E8DFD3", muted: "#6B5E55", ink: "#1B1B1B" };
const FONT = "Arial,Helvetica,sans-serif";
const PICKUP_ROOM = "SSG Office (RTL102), CIT-U";

type Step = { label: string; at: string | null };
const stepsFor = (o: Order): Step[] => [
  { label: "Order placed", at: o.created_at },
  ...(o.payment_method === "gcash" ? [{ label: "GCash payment verified", at: o.paid_at }] : []),
  { label: "Ready for pickup", at: o.ready_at },
  { label: "Claimed", at: o.claimed_at },
];

function layout(p: {
  preheader: string;
  title: string;
  lead: string;
  code: string;
  idLabel?: string;
  status?: string;
  steps?: Step[];
  items?: OrderItem[];
  total: number;
  info: [string, string][];
  note?: string;
  button: { href: string; label: string };
}) {
  const steps = p.steps
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px">${p.steps
        .map(
          (s, i) => `<tr>
          <td width="28" valign="top" style="padding:0">
            <div style="width:12px;height:12px;border-radius:12px;margin:4px 0 0 2px;${s.at ? `background:${C.maroon}` : `background:#fff;border:2px solid ${C.line};width:8px;height:8px`}"></div>
            ${i < p.steps!.length - 1 ? `<div style="width:2px;height:26px;margin-left:7px;background:${C.line}"></div>` : ""}
          </td>
          <td valign="top" style="font-family:${FONT};padding:0 0 10px">
            <div style="font-size:15px;font-weight:700;color:${s.at ? C.ink : C.muted}">${s.label}</div>
            ${s.at ? `<div style="font-size:13px;color:${C.muted}">${dateTime(s.at)}</div>` : ""}
          </td></tr>`,
        )
        .join("")}</table>`
    : "";
  const items = p.items?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid ${C.line}">${p.items
        .map(
          (i) => `<tr><td style="font-family:${FONT};font-size:15px;color:${C.ink};padding:12px 0;border-bottom:1px solid ${C.line}">${esc(i.product_name)} (${esc(i.size)}) × ${i.qty}</td>
          <td align="right" style="font-family:${FONT};font-size:15px;color:${C.ink};padding:12px 0;border-bottom:1px solid ${C.line};white-space:nowrap">${peso(i.price * i.qty)}</td></tr>`,
        )
        .join("")}<tr><td style="font-family:${FONT};font-size:18px;font-weight:800;padding:14px 0">Total</td><td align="right" style="font-family:${FONT};font-size:18px;font-weight:800;padding:14px 0">${peso(p.total)}</td></tr></table>`
    : `<p style="font-family:${FONT};font-size:18px;font-weight:800;margin:20px 0 0">Total: ${peso(p.total)}</p>`;
  const info = p.info
    .map(([k, v]) => `<p style="margin:0 0 6px;font-family:${FONT};font-size:14px;color:${C.ink}"><b>${k}:</b> ${v}</p>`)
    .join("");
  return `<!doctype html><html><body style="margin:0;padding:0;background:${C.cream}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(p.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream}"><tr><td align="center" style="padding:0 12px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
  <tr><td style="background:${C.deep};padding:18px 24px;border-radius:0 0 18px 18px">
    <a href="${site}" style="text-decoration:none"><img src="${site}/logo-gold.png" width="132" alt="Wildcats Den" style="display:block;border:0;width:132px;height:auto"></a>
  </td></tr>
  <tr><td style="padding:24px 0 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.maroon};border-radius:24px"><tr><td align="center" style="padding:30px 24px;font-family:${FONT};color:#fff">
      <div style="width:44px;height:44px;line-height:40px;border:3px solid ${C.gold};border-radius:44px;color:${C.gold};font-size:24px;font-weight:700;margin:0 auto">&#10003;</div>
      <div style="margin-top:14px;font-family:Impact,'Arial Black',${FONT};font-size:34px;line-height:1.05;letter-spacing:0.5px;text-transform:uppercase">${p.title}</div>
      <div style="margin-top:18px;font-size:12px;font-weight:700;letter-spacing:4px;color:${C.gold}">${p.idLabel ?? "YOUR ORDER ID"}</div>
      <div style="margin-top:4px;font-family:'Courier New',monospace;font-size:40px;font-weight:700;letter-spacing:8px">${esc(p.code)}</div>
      <div style="margin:14px auto 0;max-width:420px;font-size:14px;line-height:1.55;color:#F3E6E8">${p.lead}</div>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:24px 4px 0">
    ${p.status ? `<span style="display:inline-block;background:${C.gold};color:${C.deep};font-family:${FONT};font-size:14px;font-weight:700;padding:6px 14px;border-radius:999px">${p.status}</span>` : ""}
    ${steps}
    ${items}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;background:#F3EBDD;border-radius:16px"><tr><td style="padding:16px 18px">${info}${p.note ? `<p style="margin:6px 0 0;font-family:${FONT};font-size:13px;color:${C.muted}">${p.note}</p>` : ""}</td></tr></table>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px auto 0"><tr><td style="background:${C.maroon};border-radius:999px">
      <a href="${p.button.href}" style="display:inline-block;padding:13px 28px;font-family:${FONT};font-size:14px;font-weight:700;color:#fff;text-decoration:none;letter-spacing:0.5px">${p.button.label}</a>
    </td></tr></table>
    <p style="margin:26px 0 0;text-align:center;font-family:${FONT};font-size:12px;color:${C.muted}">Wildcats Den · Official CIT-U Wildcats merch · Pickup at the ${PICKUP_ROOM}</p>
  </td></tr>
</table></td></tr></table></body></html>`;
}

const orderLink = (o: Order) => ({ href: `${site}/orders/${o.id}`, label: "VIEW YOUR ORDER" });
const payLine = (o: Order) =>
  o.payment_method === "gcash"
    ? o.paid_at ? `GCash, verified` : `GCash, waiting for staff to verify your receipt`
    : o.paid_at ? "Cash, paid" : `Cash on pickup (${peso(o.total)})`;
const greet = (o: Order) => `Hi ${esc(o.name.split(" ")[0])}!`;

// ---------- Customer emails ----------

export function sendOrderPlaced(o: Order, items: OrderItem[]) {
  const next =
    o.payment_method === "gcash"
      ? "We got your GCash receipt. We'll email you once it's verified, and again when your order is ready."
      : "We'll email you when your order is ready. Pay in cash when you pick it up.";
  return send(
    o.email,
    `Order ${o.code} received`,
    layout({
      preheader: `Thanks! Order ${o.code} is in.`,
      title: "Order received",
      lead: `${greet(o)} Thanks for your order. ${next} Save this ID: you can use <b style="color:#fff">Check status</b> on the site anytime.`,
      code: o.code,
      status: "Placed",
      steps: stepsFor(o),
      items,
      total: o.total,
      info: [["Pickup", PICKUP_ROOM], ["Payment", payLine(o)]],
      note: o.paid_at ? undefined : "Unpaid orders not claimed within 7 days of ordering are cancelled.",
      button: orderLink(o),
    }),
  );
}

export function sendPaymentConfirmed(o: Order) {
  return send(
    o.email,
    `Payment confirmed for order ${o.code}`,
    layout({
      preheader: `We confirmed your ${peso(o.total)} GCash payment.`,
      title: "Payment confirmed",
      lead: `${greet(o)} We've verified your GCash payment of <b style="color:#fff">${peso(o.total)}</b>. We're preparing your order now and will email you when it's ready for pickup.`,
      code: o.code,
      status: "Payment verified",
      steps: stepsFor(o),
      total: o.total,
      info: [["Pickup", PICKUP_ROOM], ["Payment", payLine(o)]],
      button: orderLink(o),
    }),
  );
}

export function sendReadyForPickup(o: Order) {
  return send(
    o.email,
    `Order ${o.code} is ready for pickup`,
    layout({
      preheader: `Your order is ready. Look for a CNL officer in RTL102.`,
      title: "Ready for pickup",
      lead: `${greet(o)} Your order is ready. Go to the <b style="color:#fff">SSG Office (RTL102)</b>, look for a <b style="color:#fff">CNL officer</b>, and show this order ID.${o.paid_at ? "" : ` Please bring <b style="color:#fff">${peso(o.total)}</b> in cash.`}`,
      code: o.code,
      status: "Ready for pickup",
      steps: stepsFor(o),
      total: o.total,
      info: [["Where", "SSG Office, RTL102. Look for a CNL officer"], ["Payment", payLine(o)]],
      note: o.paid_at ? undefined : "Unpaid orders not claimed within 7 days of ordering are cancelled.",
      button: orderLink(o),
    }),
  );
}

export function sendClaimed(o: Order) {
  return send(
    o.email,
    `Order ${o.code} claimed. Thank you!`,
    layout({
      preheader: "Thanks for supporting the Wildcats Den!",
      title: "Order claimed",
      lead: `${greet(o)} You've picked up your order${o.released_by ? ` from ${esc(o.released_by)}` : ""}. Thanks for supporting the Wildcats Den. All hail Wildcats!`,
      code: o.code,
      status: "Claimed",
      steps: stepsFor(o),
      total: o.total,
      info: [["Picked up", o.claimed_at ? dateTime(o.claimed_at) : "Today"], ["Payment", payLine(o)]],
      button: orderLink(o),
    }),
  );
}

// ---------- Staff email ----------

/** A sign-in link that works on a device that has never opened the admin invite link, then opens `path`.
 * Carries the admin access code, so it is used only in emails to staff accounts, never to customers. */
function staffLink(path: string) {
  const q = new URLSearchParams({ next: path });
  const gate = process.env.ADMIN_GATE_TOKEN?.trim();
  if (gate) q.set("access", gate);
  return `${site}/admin/login?${q}`;
}

/** Tells every staff account about a new order (one email to all of them). */
export async function sendStaffNewOrder(o: Order, items: OrderItem[]) {
  const supabase = adminDb();
  const [{ data: profiles }, { data: users }] = await Promise.all([
    supabase.from("profiles").select("id"),
    supabase.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const ids = new Set((profiles ?? []).map((p) => p.id as string));
  const staff = (users?.users ?? []).filter((u) => ids.has(u.id) && u.email).map((u) => u.email!);
  if (staff.length === 0) return;
  const gcash = o.payment_method === "gcash";
  return send(
    staff,
    `New order ${o.code} · ${peso(o.total)} · ${gcash ? "GCash to verify" : "Cash"}`,
    layout({
      preheader: `${o.name} ordered ${items.length} item${items.length === 1 ? "" : "s"}.`,
      title: "New order",
      lead: gcash
        ? `<b style="color:#fff">${esc(o.name)}</b> paid by GCash. Check the receipt in admin and confirm the payment.`
        : `<b style="color:#fff">${esc(o.name)}</b> will pay cash at pickup. Prepare the order and mark it ready.`,
      code: o.code,
      idLabel: "ORDER ID",
      status: gcash ? "GCash to verify" : "To prepare",
      items,
      total: o.total,
      info: [
        ["Customer", `${esc(o.name)}${o.cit_student ? " · CIT-U student" : ""}`],
        ["Contact", `${esc(o.email)} · ${esc(o.phone)}`],
        ["Payment", gcash ? `GCash · reference ${esc(o.gcash_ref)}` : "Cash on pickup"],
      ],
      button: { href: staffLink(`/admin/orders/${o.id}`), label: "OPEN IN ADMIN" },
    }),
  );
}
