import { SubmitButton } from "@/components/confirm-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/server";
import { removeHandler, removeStaff, setRole } from "../../actions";
import { AddHandlerForm } from "./add-handler-form";
import { AddStaffForm } from "./add-staff-form";

export default async function StaffPage() {
  const me = await requireAdmin();
  const supabase = adminDb();
  const [{ data: profiles }, { data: users }, { data: handlers }] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at"),
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("handlers").select("id, name").order("name"),
  ]);
  const email = (id: string) => users?.users.find((u) => u.id === id)?.email ?? "";

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Staff accounts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Each officer signs in with their own personal email and private password. Admins can add, promote, or remove accounts.
        </p>
      </div>

      {/* Mobile Staff Cards */}
      <div className="space-y-3 md:hidden">
        {(profiles ?? []).map((p) => (
          <div key={p.id} className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {p.full_name || "—"}
                  {p.id === me.id && <span className="ml-1.5 rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">you</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">{email(p.id)}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${p.role === "admin" ? "bg-maroon/10 text-maroon" : "bg-secondary text-foreground"}`}>
                {p.role}
              </span>
            </div>
            {p.id !== me.id && (
              <div className="mt-3 flex gap-2 border-t border-black/[0.05] pt-3">
                <form action={setRole} className="flex-1">
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="role" value={p.role === "admin" ? "staff" : "admin"} />
                  <SubmitButton variant="outline" size="sm" className="w-full rounded-xl">
                    {p.role === "admin" ? "Make staff" : "Make admin"}
                  </SubmitButton>
                </form>
                <form action={removeStaff} className="flex-1">
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton variant="destructive" size="sm" className="w-full rounded-xl" confirm={`Remove ${email(p.id)}? They will no longer be able to sign in.`}>
                    Remove
                  </SubmitButton>
                </form>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Staff Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/40 hover:bg-secondary/40">
              <TableHead className="pl-5">Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="pr-5" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(profiles ?? []).map((p) => (
              <TableRow key={p.id}>
                <TableCell className="pl-5 font-medium">
                  {p.full_name || "—"}
                  {p.id === me.id && <span className="ml-1.5 rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">you</span>}
                </TableCell>
                <TableCell>{email(p.id)}</TableCell>
                <TableCell>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${p.role === "admin" ? "bg-maroon/10 text-maroon" : "bg-secondary text-foreground"}`}>
                    {p.role}
                  </span>
                </TableCell>
                <TableCell className="pr-5">
                  {p.id !== me.id && (
                    <div className="flex justify-end gap-2">
                      <form action={setRole}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="role" value={p.role === "admin" ? "staff" : "admin"} />
                        <SubmitButton variant="outline" size="sm" className="rounded-lg">
                          {p.role === "admin" ? "Make staff" : "Make admin"}
                        </SubmitButton>
                      </form>
                      <form action={removeStaff}>
                        <input type="hidden" name="id" value={p.id} />
                        <SubmitButton variant="destructive" size="sm" className="rounded-lg" confirm={`Remove ${email(p.id)}? They will no longer be able to sign in.`}>
                          Remove
                        </SubmitButton>
                      </form>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <AddStaffForm />

      <section className="space-y-4 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div>
          <h2 className="font-bold">Names without an account</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Volunteers who help prepare or hand over orders but don&apos;t sign in. They show up in the Prepared by and Released by lists alongside staff.
          </p>
        </div>
        {(handlers ?? []).length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {(handlers ?? []).map((h) => (
              <li key={h.id} className="flex items-center gap-1 rounded-full bg-secondary py-1 pr-1 pl-3 text-sm">
                {h.name}
                <form action={removeHandler}>
                  <input type="hidden" name="id" value={h.id} />
                  <SubmitButton variant="ghost" size="sm" className="h-7 rounded-full px-2 text-xs text-muted-foreground hover:text-destructive" confirm={`Remove ${h.name} from the list? Past orders keep their name.`}>
                    Remove
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AddHandlerForm />
      </section>
    </div>
  );
}
