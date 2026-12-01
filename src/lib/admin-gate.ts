import { createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_GATE_COOKIE = "wd_admin_gate";

export function gateCookieValue(token: string) {
  return createHash("sha256").update(`wildcats-den-gate:${token}`).digest("hex");
}

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
