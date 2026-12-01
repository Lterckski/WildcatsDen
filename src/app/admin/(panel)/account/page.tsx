import { requireStaff } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default async function AccountPage() {
  const me = await requireStaff();

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">My account</h1>
      <section className="space-y-1 rounded-2xl border border-black/[0.06] bg-white p-6 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <h2 className="mb-2 font-bold">Signed in as</h2>
        <p className="font-semibold">{me.full_name || "—"}</p>
        <p className="text-muted-foreground">{me.email}</p>
        <span className="mt-2 inline-block rounded-full bg-maroon/10 px-3 py-0.5 text-xs font-semibold tracking-wide text-maroon uppercase">
          {me.role}
        </span>
      </section>
      <PasswordForm />
    </div>
  );
}
