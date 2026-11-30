import type { ReactNode } from "react";

// Placeholders in [brackets] must be filled in by the SSG before launch. These pages are templates, not legal advice.
export const ORG = "[Supreme Student Government of Cebu Institute of Technology – University]";
export const CONTACT_EMAIL = "[contact email]";
export const DPO = "[Data Protection Officer name]";
export const UPDATED = "November 28, 2026";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 md:px-8">
      <h1 className="font-display text-5xl tracking-tight text-maroon-deep md:text-6xl">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated {UPDATED}</p>
      <div className="mt-8 space-y-4 text-[15px] leading-relaxed [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-maroon-deep [&_li]:ml-5 [&_li]:list-disc [&_a]:font-semibold [&_a]:text-maroon [&_a]:underline">
        {children}
      </div>
    </article>
  );
}
