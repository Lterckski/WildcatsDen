"use client";

import { useActionState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { findOrder, type StatusState } from "../actions";

export function StatusForm() {
  const [state, action, pending] = useActionState<StatusState, FormData>(findOrder, {});
  return (
    <form action={action} className="mt-8 space-y-3">
      <label htmlFor="code" className="text-sm font-semibold">Order ID</label>
      <div className="flex gap-2">
        <Input
          id="code"
          name="code"
          required
          defaultValue={state.code}
          placeholder="e.g. FFD6DE"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={7}
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? "code-error" : undefined}
          className="h-12 rounded-full bg-white px-5 font-mono text-lg tracking-[0.2em] uppercase"
        />
        <Button type="submit" disabled={pending} className="h-12 shrink-0 rounded-full px-6 font-bold">
          <Search className="size-4" /> {pending ? "Finding…" : "Check"}
        </Button>
      </div>
      {state.error && (
        <p id="code-error" role="alert" className="animate-in fade-in text-sm font-medium text-destructive">{state.error}</p>
      )}
    </form>
  );
}
