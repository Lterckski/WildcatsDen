"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function Confirm() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="destructive" disabled={pending} className="h-11 flex-1 rounded-xl font-semibold">
      {pending ? "Moving back…" : "Move back"}
    </Button>
  );
}

/** Admin-only: asks for a reason, then moves the order back one step. */
export function StepBackButton({
  id,
  code,
  from,
  to,
  effect,
  redo,
  action,
  className = "",
}: {
  id: string;
  code: string;
  from: string;
  to: string;
  effect: string;
  redo: string;
  action: (form: FormData) => Promise<void>;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button type="button" variant="outline" className={`h-11 w-full rounded-xl px-5 font-semibold sm:w-auto ${className}`} onClick={() => dialog.current?.showModal()}>
        <Undo2 className="size-4" /> Move back to {to}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`stepback-${id}`}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl bg-white p-0 text-left text-foreground shadow-2xl backdrop:bg-maroon-deep/40 backdrop:backdrop-blur-[2px] open:animate-in open:fade-in open:zoom-in-95"
      >
        <form
          action={async (form) => {
            await action(form);
            dialog.current?.close();
          }}
          className="space-y-5 p-6"
        >
          <input type="hidden" name="id" value={id} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <Undo2 className="size-5" />
              </span>
              <div>
                <h2 id={`stepback-${id}`} className="text-lg font-extrabold tracking-tight">Move back a step</h2>
                <p className="text-sm text-muted-foreground">
                  <span className="font-mono font-bold text-maroon">{code}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {from} → <b className="text-foreground">{to}</b>
                </p>
              </div>
            </div>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>

          <ul className="space-y-1.5 rounded-xl bg-secondary px-3.5 py-3 text-sm">
            <li>{effect}</li>
            <li>The customer isn&apos;t emailed now. {redo}</li>
            <li>Your name and reason are saved on the order.</li>
          </ul>

          <label className="block space-y-2">
            <span className="text-sm font-semibold">Reason</span>
            <textarea
              name="reason"
              required
              minLength={3}
              maxLength={300}
              rows={3}
              placeholder="e.g. Confirmed the payment before the emails were turned on"
              className="w-full rounded-xl border border-input bg-white px-3 py-2.5 text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            />
          </label>

          <div className="flex gap-3">
            <Button type="button" variant="outline" className="h-11 flex-1 rounded-xl" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Confirm />
          </div>
        </form>
      </dialog>
    </>
  );
}
