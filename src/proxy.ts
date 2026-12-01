import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_GATE_COOKIE, gateCookieValue, safeEqual } from "@/lib/admin-gate";

const GATE_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

// Stealth gate + staff session refresh. Pages and actions still verify the role themselves (lib/auth.ts).
export async function proxy(request: NextRequest) {
  const gateToken = process.env.ADMIN_GATE_TOKEN?.trim();
  if (gateToken) {
    const expectedCookie = gateCookieValue(gateToken);
    const providedAccess = request.nextUrl.searchParams.get("access");

    // Private invite link: /admin/login?access=<ADMIN_GATE_TOKEN> sets an HttpOnly gate cookie and strips the token from the URL.
    if (request.nextUrl.pathname === "/admin/login" && providedAccess && safeEqual(providedAccess, gateToken)) {
      const cleanUrl = request.nextUrl.clone();
      cleanUrl.searchParams.delete("access");
      const redirectRes = NextResponse.redirect(cleanUrl);
      redirectRes.cookies.set(ADMIN_GATE_COOKIE, expectedCookie, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/admin",
        maxAge: GATE_MAX_AGE,
      });
      redirectRes.headers.set("X-Robots-Tag", "noindex, nofollow");
      return redirectRes;
    }

    const cookieVal = request.cookies.get(ADMIN_GATE_COOKIE)?.value ?? "";
    if (!safeEqual(cookieVal, expectedCookie)) {
      // Return a standard 404 page so /admin looks nonexistent to shoppers and scanners.
      const hidden = NextResponse.rewrite(new URL("/_404", request.url), { status: 404 });
      hidden.headers.set("X-Robots-Tag", "noindex, nofollow");
      return hidden;
    }
  }

  let response = NextResponse.next({ request });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        response.headers.set("X-Robots-Tag", "noindex, nofollow");
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  // Verifies JWT locally via cached JWKS (~1ms) and only refreshes over network when the access token expires.
  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
