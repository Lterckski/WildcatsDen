"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

const TOKEN = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN;

/** Cookie-free visit counts (Cloudflare Web Analytics). Off until the token is set. */
export function VisitorAnalytics() {
  const pathname = usePathname();
  // An order's link is the key to that order, so it must never reach Cloudflare. Order pages don't load the
  // counter, spa: false stops it reporting in-site page changes, and this drops the report it sends on leaving.
  useEffect(() => {
    if (!TOKEN) return;
    const send = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => window.location.pathname.startsWith("/orders/") || send(url, data);
    return () => {
      navigator.sendBeacon = send;
    };
  }, []);

  if (!TOKEN || pathname.startsWith("/orders/")) return null;
  return (
    <Script
      src="https://static.cloudflareinsights.com/beacon.min.js"
      strategy="afterInteractive"
      data-cf-beacon={JSON.stringify({ token: TOKEN, spa: false })}
    />
  );
}
