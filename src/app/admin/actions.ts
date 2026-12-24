"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { invalidateStaffCache, requireAdmin, requireStaff, safeAdminPath } from "@/lib/auth";
import { sendClaimed, sendPaymentConfirmed, sendReadyForPickup } from "@/lib/email";
import { adminDb, db } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

export type FormState = { error?: string; ok?: string };

const text = (form: FormData, k: string) => String(form.get(k) ?? "").trim();

// ---------- Sign in ----------

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email: text(form, "email"), password: text(form, "password") });
  if (error) return { error: "Wrong email or password." };
  redirect(safeAdminPath(form.get("next")));
}

export async function signOut() {
  invalidateStaffCache();
  await (await db()).auth.signOut();
  redirect("/admin/login");
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const password = text(form, "password");
  const confirm = text(form, "confirm");
  if (password.length < 8) return { error: "Your new password needs at least 8 characters." };
  if (password !== confirm) return { error: "Passwords do not match." };
  const { error } = await (await db()).auth.updateUser({ password });
  if (error) return { error: error.message };
  return { ok: "Password updated. Use your new password next time you sign in." };
}

// ---------- Orders ----------

async function getOrder(id: string) {
  const { data } = await (await db()).from("orders").select("*").eq("id", id).single();
  if (!data) throw new Error("Order not found");
  return data as Order;
}

async function updateOrder(id: string, patch: Partial<Order>) {
  const { data, error } = await (await db()).from("orders").update(patch).eq("id", id).select().single();
  if (error) throw error;
  revalidatePath("/admin", "layout");
  return data as Order;
}

export async function verifyPayment(form: FormData) {
  await requireStaff();
  const o = await getOrder(text(form, "id"));
  if (o.payment_method !== "gcash" || o.paid_at || o.status === "cancelled") return;
  const paid = await updateOrder(o.id, { paid_at: new Date().toISOString() });
  after(() => sendPaymentConfirmed(paid)); // emails never hold up the admin screen
}

/** The staff member picked in the handoff dialog; falls back to whoever is signed in. */
const handledBy = (form: FormData, me: { full_name: string; email: string }) =>
  (text(form, "by") || me.full_name || me.email).slice(0, 80);

export async function markReady(form: FormData) {
  const me = await requireStaff();
  const o = await getOrder(text(form, "id"));
  if (o.status !== "pending" || (o.payment_method === "gcash" && !o.paid_at)) return;
  const updated = await updateOrder(o.id, { status: "ready", ready_at: new Date().toISOString(), prepared_by: handledBy(form, me) });
  after(() => sendReadyForPickup(updated));
}

export async function markClaimed(form: FormData) {
  const me = await requireStaff();
  const id = text(form, "id");
  const { data, error } = await adminDb().rpc("claim_order", { p_order: id });
  if (error) throw error;
  if (data) {
    const { data: claimed } = await adminDb().from("orders").update({ released_by: handledBy(form, me) }).eq("id", id).select().single();
    if (claimed) after(() => sendClaimed(claimed as Order));
  }
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
}

/** Admins only: moves an order back one step (see step_back_order in 0007). Sends no email; redoing the step does. */
export async function stepBackOrder(form: FormData) {
  const me = await requireAdmin();
  const reason = text(form, "reason");
  if (reason.length < 3) return;
  const { error } = await adminDb().rpc("step_back_order", { p_order: text(form, "id"), p_reason: reason.slice(0, 300), p_by: me.full_name || me.email });
  if (error) throw error;
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
}

export async function cancelOrder(form: FormData) {
  const me = await requireStaff();
  const { error } = await adminDb().rpc("cancel_order", { p_order: text(form, "id"), p_reason: `Cancelled by ${me.full_name || me.email}` });
  if (error) throw error;
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
}

// ---------- Products ----------

const PUBLIC_PHOTOS = "/storage/v1/object/public/products/";

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const supabase = await db();
  const id = text(form, "id");
  const name = text(form, "name");
  const slug = (text(form, "slug") || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!name || !slug) return { error: "Name is required." };

  let variants: { id?: string; size: string; price: number; stock: number }[];
  let kept: string[];
  try {
    variants = JSON.parse(text(form, "variants"));
    kept = JSON.parse(text(form, "images"));
  } catch {
    return { error: "Something went wrong reading the form. Please reload." };
  }
  variants = variants.map((v) => ({ ...v, size: v.size.trim() })).filter((v) => v.size);
  if (variants.length === 0) return { error: "Add at least one size." };
  if (variants.some((v) => !Number.isInteger(v.stock) || v.stock < 0)) return { error: "Stock must be 0 or more." };
  if (variants.some((v) => !Number.isInteger(v.price) || v.price <= 0)) return { error: "Every size needs a price in whole pesos." };
  if (new Set(variants.map((v) => v.size.toLowerCase())).size !== variants.length) return { error: "Each size can only appear once." };

  const uploads = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const added: string[] = [];
  for (const file of uploads) {
    if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) return { error: "Photos must be images under 2 MB." };
    const path = `${crypto.randomUUID()}.webp`;
    const { error } = await supabase.storage.from("products").upload(path, file, { contentType: file.type });
    if (error) return { error: `Photo upload failed: ${error.message}` };
    added.push(supabase.storage.from("products").getPublicUrl(path).data.publicUrl);
  }

  const row = {
    name,
    slug,
    category: text(form, "category") || "Tees",
    design: text(form, "design").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    color: text(form, "color"),
    swatch: [text(form, "swatch_garment"), text(form, "swatch_print")].filter((c) => /^#[0-9a-f]{6}$/i.test(c)),
    description: text(form, "description"),
    active: form.get("active") === "on",
    images: [...kept, ...added],
  };
  const saved = id
    ? await supabase.from("products").update(row).eq("id", id).select("id, images").single()
    : await supabase.from("products").insert(row).select("id, images").single();
  if (saved.error) return { error: saved.error.code === "23505" ? "Another product already uses that link name." : saved.error.message };
  const productId = saved.data.id as string;

  // Photos removed from a product are deleted from storage to stay inside the free 1 GB.
  const removed = text(form, "removed_images");
  if (removed) {
    const paths = (JSON.parse(removed) as string[]).filter((u) => u.includes(PUBLIC_PHOTOS)).map((u) => u.split(PUBLIC_PHOTOS)[1]);
    if (paths.length) await supabase.storage.from("products").remove(paths);
  }

  const { data: existing } = await supabase.from("variants").select("id").eq("product_id", productId);
  const keepIds = new Set(variants.map((v) => v.id).filter(Boolean));
  const drop = (existing ?? []).filter((v) => !keepIds.has(v.id)).map((v) => v.id);
  if (drop.length) await supabase.from("variants").delete().in("id", drop);
  for (const [i, v] of variants.entries()) {
    const r = v.id
      ? await supabase.from("variants").update({ size: v.size, price: v.price, stock: v.stock, sort: i }).eq("id", v.id)
      : await supabase.from("variants").insert({ product_id: productId, size: v.size, price: v.price, stock: v.stock, sort: i });
    if (r.error) return { error: r.error.message };
  }

  revalidatePath("/", "layout");
  redirect(`/admin/products/${productId}?saved=1`);
}

export async function adjustStock(form: FormData) {
  await requireStaff();
  const variantId = text(form, "variant_id");
  const delta = Number(text(form, "delta"));
  if (!variantId || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 500) return;
  const { error } = await adminDb().rpc("adjust_stock", { p_variant: variantId, p_delta: delta });
  if (error) throw error;
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
}

export async function recordDeliveredBatch(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireStaff();
  const batchNo = text(form, "batch_no");
  const dateReceived = text(form, "date_received");
  const receivedBy = text(form, "received_by") || me.full_name || me.email;
  const status = text(form, "status") || "Received by SSG";
  const remarks = text(form, "remarks");

  if (!batchNo) return { error: "Please enter a batch number." };
  if (dateReceived && !/^\d{4}-\d{2}-\d{2}$/.test(dateReceived)) return { error: "Please pick a valid date received." };

  let items: { variant_id: string; qty: number }[];
  try {
    items = (JSON.parse(text(form, "items")) as { variant_id: string; qty: number }[])
      .map((i) => ({ variant_id: String(i.variant_id), qty: Number(i.qty) }))
      .filter((i) => Number.isInteger(i.qty) && i.qty > 0);
  } catch {
    return { error: "Could not read batch quantities. Please try again." };
  }
  if (items.length === 0) return { error: "Enter at least one quantity greater than 0." };

  const totalUnits = items.reduce((n, i) => n + i.qty, 0);
  const supabase = adminDb();
  const { error } = await supabase.rpc("record_stock_batch", {
    p_batch_no: batchNo,
    p_date_received: dateReceived || null,
    p_received_by: receivedBy,
    p_status: status,
    p_remarks: remarks,
    p_created_by: me.id,
    p_items: items,
  });

  if (error) {
    // Graceful fallback if 0005_stock_batches.sql hasn't been applied in Supabase yet: still apply bulk stock increments.
    if (error.code === "PGRST202") {
      for (const it of items) {
        const r = await supabase.rpc("adjust_stock", { p_variant: it.variant_id, p_delta: it.qty });
        if (r.error) return { error: r.error.message };
      }
      revalidatePath("/", "layout");
      revalidatePath("/admin", "layout");
      return { ok: `Added ${totalUnits} units to stock. Run 0005_stock_batches.sql in Supabase to also save batch history.` };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
  return { ok: `Batch ${batchNo} logged — added ${totalUnits} units to on-hand stock.` };
}

export async function deleteProduct(form: FormData) {
  await requireStaff();
  const id = text(form, "id");
  const fromEdit = text(form, "redirect") === "1";
  if (!id) return;
  const supabase = await db();
  const { data: prod } = await supabase.from("products").select("images").eq("id", id).maybeSingle();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
  const images = (prod?.images as string[] | undefined) ?? [];
  const paths = images.filter((u) => u.includes(PUBLIC_PHOTOS)).map((u) => u.split(PUBLIC_PHOTOS)[1]);
  if (paths.length) await supabase.storage.from("products").remove(paths);
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
  if (fromEdit) redirect("/admin/products");
}

// ---------- Staff accounts (admin only) ----------

export async function addStaff(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const email = text(form, "email").toLowerCase();
  const password = text(form, "password");
  const role = text(form, "role") === "admin" ? "admin" : "staff";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
  if (password.length < 8) return { error: "The password needs at least 8 characters." };
  const supabase = adminDb();
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) return { error: error?.message ?? "Could not create the account." };
  const { error: pErr } = await supabase.from("profiles").insert({ id: data.user.id, full_name: text(form, "full_name"), role });
  if (pErr) {
    await supabase.auth.admin.deleteUser(data.user.id);
    return { error: pErr.message };
  }
  revalidatePath("/admin/staff");
  return { ok: `Added ${email}. Share the temporary password privately so they can set their own under My password.` };
}

export async function setRole(form: FormData) {
  const me = await requireAdmin();
  const id = text(form, "id");
  if (id === me.id) return; // an admin can't demote themselves and lock everyone out
  await adminDb().from("profiles").update({ role: text(form, "role") === "admin" ? "admin" : "staff" }).eq("id", id);
  invalidateStaffCache(id);
  revalidatePath("/admin/staff");
}

export async function removeStaff(form: FormData) {
  const me = await requireAdmin();
  const id = text(form, "id");
  if (id === me.id) return;
  await adminDb().auth.admin.deleteUser(id);
  invalidateStaffCache(id);
  revalidatePath("/admin/staff");
}

// ---------- Handlers: names in the Prepared by / Released by dropdown ----------

/** Staff with accounts plus helpers without one, sorted, for the handoff dropdowns. */
export async function handlerNames(): Promise<string[]> {
  await requireStaff();
  const supabase = adminDb();
  const [{ data: profiles }, { data: extra }] = await Promise.all([
    supabase.from("profiles").select("full_name"),
    supabase.from("handlers").select("name"),
  ]);
  const names = [...(profiles ?? []).map((p) => p.full_name as string), ...(extra ?? []).map((h) => h.name as string)];
  return [...new Set(names.map((n) => n?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export async function addHandler(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const name = text(form, "name").replace(/\s+/g, " ");
  if (!name || name.length > 80) return { error: "Enter a name (up to 80 characters)." };
  const { error } = await adminDb().from("handlers").insert({ name });
  if (error) return { error: error.code === "23505" ? `${name} is already on the list.` : error.message };
  revalidatePath("/admin", "layout");
  return { ok: `Added ${name}. They now appear in the Prepared by and Released by lists.` };
}

export async function removeHandler(form: FormData) {
  await requireAdmin();
  await adminDb().from("handlers").delete().eq("id", text(form, "id"));
  revalidatePath("/admin", "layout");
}
