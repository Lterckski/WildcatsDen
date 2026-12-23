import { redirect } from "next/navigation";
import { currentStaff, safeAdminPath } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const sp = await searchParams;
  const next = safeAdminPath(sp.next);
  // Already signed in (e.g. from the staff email button): go straight to the page.
  if (sp.error !== "no-access" && (await currentStaff())) redirect(next);
  const initialError =
    sp.error === "no-access"
      ? "This account does not have staff access. Ask an admin to add your email."
      : undefined;
  return <LoginForm initialError={initialError} next={next} />;
}
