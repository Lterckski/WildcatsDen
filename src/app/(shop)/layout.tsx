import Link from "next/link";
import { CartProvider } from "@/components/cart";
import { BagLink } from "@/components/bag-link";
import { Logo } from "@/components/logo";
import { SectionLink } from "@/components/section-link";
import { VisitorAnalytics } from "@/components/visitor-analytics";
import { PICKUP } from "@/lib/format";

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <CartProvider>
      <a href="#content" className="sr-only z-50 rounded-full bg-gold px-4 py-2 font-bold text-maroon-deep focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 bg-maroon-deep/95 text-white backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
          <Link href="/" className="hover:opacity-80">
            <Logo tone="gold" className="h-11 md:h-12" />
          </Link>
          <nav className="flex items-center gap-0.5 text-sm font-semibold sm:gap-1">
            {/* "Shop" hides on phones to make room for Check status; Tees and Bags cover the same sections. */}
            {[["shop", "Shop", "hidden sm:inline-flex"], ["tees", "Tees", "inline-flex"], ["bags", "Bags", "inline-flex"]].map(([section, label, cls]) => (
              <SectionLink key={section} section={section} className={`${cls} min-h-11 items-center rounded-full px-3 py-2 hover:bg-white/10 hover:text-gold sm:px-4`}>{label}</SectionLink>
            ))}
            <Link href="/status" className="inline-flex min-h-11 items-center rounded-full px-3 py-2 whitespace-nowrap hover:bg-white/10 hover:text-gold sm:px-4">
              <span className="sm:hidden">Status</span>
              <span className="hidden sm:inline">Check status</span>
            </Link>
            <BagLink />
          </nav>
        </div>
      </header>
      <main id="content" className="flex-1">{children}</main>
      <footer className="zebra relative mt-24 overflow-hidden bg-maroon-deep text-white/80">
        <div className="absolute inset-0 bg-maroon-deep/85" />
        <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-8 md:px-8">
          <div className="grid gap-10 text-sm md:grid-cols-[2fr_1fr_1fr]">
            <div>
              <Logo tone="gold" className="h-20" />
              <p className="mt-4 max-w-xs">The official merch store of the CIT-U Wildcats. Made by students, for the pride.</p>
            </div>
            <div>
              <h3 className="font-display text-lg tracking-wider text-gold">PICKUP</h3>
              <p className="mt-2">{PICKUP}. Bring your order code. Unpaid orders not claimed within 7 days are cancelled.</p>
            </div>
            <div>
              <h3 className="font-display text-lg tracking-wider text-gold">FOLLOW</h3>
              <a className="link-underline mt-2 inline-block hover:text-gold" href="https://www.facebook.com/wildcatscit" target="_blank" rel="noreferrer">
                facebook.com/wildcatscit
              </a>
            </div>
          </div>
          <nav aria-label="Legal" className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/60">
            <Link href="/terms" className="hover:text-gold">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-gold">Privacy Policy</Link>
            <Link href="/returns" className="hover:text-gold">Pickup, Returns &amp; Refunds</Link>
          </nav>
          <p className="mt-16 font-display text-[18vw] leading-none tracking-tight text-gold/15 select-none md:text-[12rem]" aria-hidden>WILDCATS</p>
        </div>
      </footer>
      <VisitorAnalytics />
    </CartProvider>
  );
}
