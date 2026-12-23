import "server-only";
import { createTransport, type Transporter } from "nodemailer";
import { adminDb } from "./supabase/server";
import { peso, PICKUP } from "./format";
import type { Order, OrderItem } from "./types";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const esc = (s: string | null | undefined) => (s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Sent from the store's own Gmail (GMAIL_USER + a Google app password in GMAIL_APP_PASSWORD).
let transport: Transporter | null = null;
const mailer = () =>
  (transport ??= createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "") },
  }));

async function send(to: string | { bcc: string[] }, subject: string, body: string) {
  const user = process.env.GMAIL_USER;
  if (!user || !process.env.GMAIL_APP_PASSWORD) {
    console.warn(`GMAIL_USER / GMAIL_APP_PASSWORD not set; skipped email "${subject}"`);
    return;
  }
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1a1a1a">
    <div style="background:#7B2232;color:#FFD35C;padding:20px 24px;font-weight:800;letter-spacing:2px;font-size:18px">WILDCATS DEN</div>
    <div style="padding:24px;line-height:1.6">${body}</div></div>`;
  try {
    await mailer().sendMail({
      from: `Wildcats Den <${user}>`,
      ...(typeof to === "string" ? { to } : { to: user, bcc: to.bcc }),
      subject,
      html,
    });
  } catch (e) {
    // An email failure must never undo an order or a status change, so it is only logged.
    console.error(`Email "${subject}" failed:`, e instanceof Error ? e.message : e);
  }
}

const itemsTable = (items: OrderItem[], total: number) =>
  `<table style="width:100%;border-collapse:collapse;margin:16px 0">${items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.product_name)} (${esc(i.size)}) × ${i.qty}</td><td style="text-align:right;border-bottom:1px solid #eee">${peso(i.price * i.qty)}</td></tr>`,
    )
    .join("")}<tr><td style="padding:8px 0;font-weight:700">Total</td><td style="text-align:right;font-weight:700">${peso(total)}</td></tr></table>`;

const link = (o: Order) => `<p><a href="${site}/orders/${o.id}" style="color:#7B2232;font-weight:700">View your order</a></p>`;

export function sendOrderPlaced(o: Order, items: OrderItem[]) {
  const pay =
    o.payment_method === "gcash"
      ? "We received your GCash receipt. We'll email you once staff confirm your payment, and again when your order is ready for pickup."
      : `Please pay in cash when you pick up your order at the ${PICKUP}. Orders not claimed within 7 days are cancelled.`;
  return send(
    o.email,
    `Order ${o.code} received`,
    `<p>Hi ${esc(o.name)},</p><p>Thanks for your order <b>${o.code}</b>.</p>${itemsTable(items, o.total)}<p>${pay}</p>${link(o)}`,
  );
}

export function sendReadyForPickup(o: Order) {
  const pay = o.paid_at ? "Your payment is confirmed." : `Please bring ${peso(o.total)} in cash.`;
  return send(
    o.email,
    `Order ${o.code} is ready for pickup`,
    `<p>Hi ${esc(o.name)},</p><p>Your order <b>${o.code}</b> is ready. Pick it up at the <b>${PICKUP}</b> and show your order code. ${pay}</p>${
      o.paid_at ? "" : "<p>Unclaimed orders are cancelled 7 days after they were placed.</p>"
    }${link(o)}`,
  );
}

export function sendPaymentConfirmed(o: Order) {
  return send(
    o.email,
    `Payment confirmed for order ${o.code}`,
    `<p>Hi ${esc(o.name)},</p><p>We've confirmed your GCash payment of <b>${peso(o.total)}</b> for order <b>${o.code}</b>. We're preparing it now and will email you again when it's ready for pickup at the ${PICKUP}.</p>${link(o)}`,
  );
}

export function sendClaimed(o: Order) {
  return send(
    o.email,
    `Order ${o.code} claimed — thank you!`,
    `<p>Hi ${esc(o.name)},</p><p>Your order <b>${o.code}</b> was picked up${o.released_by ? ` and released by ${esc(o.released_by)}` : ""}. Thanks for supporting the Wildcats Den, and all hail Wildcats!</p>${link(o)}`,
  );
}

/** Tells every staff account about a new order (one email, staff in BCC). */
export async function sendStaffNewOrder(o: Order, items: OrderItem[]) {
  const supabase = adminDb();
  const [{ data: profiles }, { data: users }] = await Promise.all([
    supabase.from("profiles").select("id"),
    supabase.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const ids = new Set((profiles ?? []).map((p) => p.id as string));
  const bcc = (users?.users ?? []).filter((u) => ids.has(u.id) && u.email).map((u) => u.email!);
  if (bcc.length === 0) return;
  const next =
    o.payment_method === "gcash"
      ? `GCash · reference ${esc(o.gcash_ref)}. Check the receipt and confirm the payment.`
      : "Cash on pickup. Prepare it and mark it ready.";
  return send(
    { bcc },
    `New order ${o.code} · ${peso(o.total)} · ${o.payment_method === "gcash" ? "GCash to verify" : "Cash"}`,
    `<p><b>${esc(o.name)}</b> placed order <b>${o.code}</b>${o.cit_student ? " (CIT-U student)" : ""}.</p>${itemsTable(items, o.total)}<p>${next}</p><p><a href="${site}/admin/orders/${o.id}" style="color:#7B2232;font-weight:700">Open the order in admin</a></p>`,
  );
}
