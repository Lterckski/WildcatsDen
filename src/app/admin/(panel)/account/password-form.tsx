"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, type FormState } from "../../actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div>
        <h2 className="font-bold">Change your password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          If an admin created your account with a temporary password, set your own private password here.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="h-10 max-w-sm rounded-xl" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Confirm new password</Label>
        <Input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className="h-10 max-w-sm rounded-xl" />
      </div>
      {state.error && <p key={state.error} role="alert" className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">{state.error}</p>}
      {state.ok && <p key={state.ok} role="status" className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700">{state.ok}</p>}
      <Button type="submit" disabled={pending} className="h-10 rounded-xl px-6 font-semibold shadow-xs">
        {pending ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
