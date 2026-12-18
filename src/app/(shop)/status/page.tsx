import { StatusForm } from "./status-form";

export const metadata = { title: "Check order status" };

export default function StatusPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 md:py-24">
      <p className="text-sm font-semibold tracking-[0.3em] text-maroon">YOUR ORDER</p>
      <h1 className="mt-2 font-display text-6xl leading-none tracking-tight text-maroon-deep">CHECK STATUS</h1>
      <p className="mt-4 text-muted-foreground">
        Enter the 6-character order ID from your confirmation screen or email to see where your order is.
      </p>
      <StatusForm />
    </div>
  );
}
