"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { signIn, type FormState } from "../actions";

export function LoginForm({ initialError, next }: { initialError?: string; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    signIn,
    initialError ? { error: initialError } : {},
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-maroon-deep via-maroon to-maroon-deep px-4">
      <form
        action={action}
        className="rise w-full max-w-sm space-y-5 rounded-3xl border border-white/15 bg-white p-8 shadow-2xl"
      >
        <div className="space-y-1">
          <Logo className="h-14" />
          <p className="text-sm text-muted-foreground">Officer &amp; staff sign in</p>
        </div>
        <input type="hidden" name="next" value={next} />
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="username" className="h-11 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" required autoComplete="current-password" className="h-11 rounded-xl" />
        </div>
        {state.error && (
          <p
            key={state.error}
            role="alert"
            className="animate-in fade-in slide-in-from-top-1 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            {state.error}
          </p>
        )}
        <Button type="submit" disabled={pending} className="h-11 w-full rounded-xl font-bold shadow-sm">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
