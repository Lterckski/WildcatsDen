import Link from "next/link";
import { Logo } from "@/components/logo";
import { SetupNeeded } from "@/components/setup-needed";
import { requireStaff } from "@/lib/auth";
import { supabaseReady } from "@/lib/supabase/server";
import { signOut } from "../actions";
import { AdminNav } from "./admin-nav";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!supabaseReady) return <SetupNeeded />;
  const me = await requireStaff();
  return (
    <div className="flex min-h-screen select-text flex-col bg-[#f6f4f3] md:flex-row">
      <aside className="sticky top-0 z-30 flex flex-col bg-maroon-deep text-white shadow-md md:h-screen md:w-64 md:shrink-0 md:shadow-xl">
        {/* Top brand bar: compact single-row with role + sign out on mobile, full header on desktop */}
        <div className="flex items-center justify-between px-4 py-3 md:block md:p-5 md:pb-6">
          <div className="flex items-center gap-2.5 md:block">
            <Link href="/admin" prefetch={true} className="inline-block">
              <Logo tone="gold" className="h-8 md:h-10" />
            </Link>
            <p className="hidden text-xs font-medium tracking-wide text-white/55 md:mt-1.5 md:block">
              Wildcats Den Console
            </p>
          </div>
          <form action={signOut} className="flex items-center gap-2.5 md:hidden">
            <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-gold">
              {me.role}
            </span>
            <button className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-white/90 hover:bg-white/20">
              Sign out
            </button>
          </form>
        </div>

        <AdminNav isAdmin={me.role === "admin"} />

        {/* Desktop-only signed-in profile card */}
        <form action={signOut} className="mt-auto hidden p-3 md:block">
          <div className="rounded-2xl bg-white/[0.07] p-4 text-xs text-white/75">
            <p className="truncate font-semibold text-white">{me.full_name || me.email}</p>
            <p className="mt-0.5 truncate text-white/55">{me.email}</p>
            <div className="mt-3 flex items-center justify-between">
              <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-gold">
                {me.role}
              </span>
              <button className="font-medium text-white/75 underline-offset-4 hover:text-white hover:underline">
                Sign out
              </button>
            </div>
          </div>
        </form>
      </aside>
      <main id="content" className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
