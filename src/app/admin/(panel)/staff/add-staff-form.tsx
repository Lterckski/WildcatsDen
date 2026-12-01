"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addStaff, type FormState } from "../../actions";

export function AddStaffForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addStaff, {});
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:grid-cols-2">
      <div className="sm:col-span-2">
        <h2 className="font-bold">Add an officer account</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Share the private staff entry link and temporary password privately with the officer.</p>
      </div>
      <div className="space-y-2"><Label htmlFor="full_name">Name</Label><Input id="full_name" name="full_name" required className="h-10 rounded-xl" /></div>
      <div className="space-y-2"><Label htmlFor="email">Personal email</Label><Input id="email" name="email" type="email" required className="h-10 rounded-xl" /></div>
      <div className="space-y-2"><Label htmlFor="password">Temporary password</Label><Input id="password" name="password" type="text" minLength={8} required autoComplete="new-password" className="h-10 rounded-xl" /></div>
      <div className="space-y-2">
        <Label htmlFor="role">Role</Label>
        <select id="role" name="role" className="h-10 w-full rounded-xl border border-input bg-transparent px-3 text-sm">
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      {state.error && <p key={state.error} role="alert" className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive sm:col-span-2">{state.error}</p>}
      {state.ok && <p key={state.ok} role="status" className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700 sm:col-span-2">{state.ok}</p>}
      <Button type="submit" disabled={pending} className="h-10 w-fit rounded-xl px-6 font-semibold shadow-xs">
        {pending ? "Adding…" : "Add account"}
      </Button>
    </form>
  );
}
