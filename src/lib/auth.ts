import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";
import type { Role } from "./types";

export type Staff = { id: string; email: string; full_name: string; role: Role };

const PROFILE_TTL_MS = 60_000;
const profileCache = new Map<string, { full_name: string; role: Role; exp: number }>();

export function invalidateStaffCache(userId?: string) {
  if (userId) profileCache.delete(userId);
  else profileCache.clear();
}

/** Deduplicates auth + profile lookups within a request and verifies JWTs locally via getClaims(). */
const getStaffSession = cache(async (): Promise<{ status: "anon" } | { status: "no-access" } | { status: "ok"; staff: Staff }> => {
  const supabase = await db();
  const { data, error } = await supabase.auth.getClaims();
  const sub = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  if (error || !sub) return { status: "anon" };
  const email = typeof data?.claims?.email === "string" ? data.claims.email : "";

  const cached = profileCache.get(sub);
  if (cached && cached.exp > Date.now()) {
    return { status: "ok", staff: { id: sub, email, full_name: cached.full_name, role: cached.role } };
  }

  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", sub).single();
  if (!profile) return { status: "no-access" };
  const role = profile.role as Role;
  const full_name = profile.full_name as string;
  profileCache.set(sub, { full_name, role, exp: Date.now() + PROFILE_TTL_MS });
  return { status: "ok", staff: { id: sub, email, full_name, role } };
});

/** Where to go after sign-in: only this site's own admin pages, never another site. */
export function safeAdminPath(next: unknown): string {
  return typeof next === "string" && /^\/admin(\/[\w\-/]*)?$/.test(next) && !next.startsWith("/admin/login") ? next : "/admin";
}

/** The signed-in staff member, if any, without redirecting. */
export async function currentStaff(): Promise<Staff | null> {
  const res = await getStaffSession();
  return res.status === "ok" ? res.staff : null;
}

/** The signed-in staff member, or a redirect to the login page. Call it in every admin page and action. */
export async function requireStaff(): Promise<Staff> {
  const res = await getStaffSession();
  if (res.status === "anon") redirect("/admin/login");
  if (res.status === "no-access") redirect("/admin/login?error=no-access");
  return res.staff;
}

export async function requireAdmin(): Promise<Staff> {
  const me = await requireStaff();
  if (me.role !== "admin") redirect("/admin");
  return me;
}
