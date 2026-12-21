"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";

type SectionLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Target section id on the homepage (without leading '#'), e.g. "tees". */
  section: string;
};

/**
 * Anchor link to a homepage section (`/#tees`, `/#bags`, `/#shop`, `/#how`).
 * When already on `/`, scrolls directly to the target element so repeated taps
 * (even when the URL hash already matches) work reliably on mobile without
 * Next.js router stutter or no-ops.
 */
export function SectionLink({ section, onClick, ...props }: SectionLinkProps) {
  const pathname = usePathname();
  const href = `/#${section}`;

  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (pathname !== "/") return;

    const target = document.getElementById(section);
    if (!target) return;

    e.preventDefault();
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    if (window.location.hash !== `#${section}`) {
      window.history.replaceState(null, "", href);
    }
  }

  return <Link href={href} onClick={handleClick} {...props} />;
}
