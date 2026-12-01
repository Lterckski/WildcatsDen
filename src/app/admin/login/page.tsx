import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const sp = await searchParams;
  const initialError =
    sp.error === "no-access"
      ? "This account does not have staff access. Ask an admin to add your email."
      : undefined;
  return <LoginForm initialError={initialError} />;
}
