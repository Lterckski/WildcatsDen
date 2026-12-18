"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addHandler, type FormState } from "../../actions";

export function AddHandlerForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addHandler, {});
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row">
      <Input name="name" required maxLength={80} placeholder="e.g. Juan Dela Cruz" aria-label="Name" className="h-10 rounded-xl" />
      <Button type="submit" disabled={pending} className="h-10 shrink-0 rounded-xl px-5">{pending ? "Adding…" : "Add name"}</Button>
      {state.error && <p role="alert" className="text-sm text-destructive sm:basis-full">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-green-700 sm:basis-full">{state.ok}</p>}
    </form>
  );
}
