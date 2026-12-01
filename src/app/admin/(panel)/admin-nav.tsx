"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, ClipboardList, ExternalLink, KeyRound, Package, Users } from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: typeof ClipboardList;
  match: (pathname: string) => boolean;
};

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const [clicked, setClicked] = useState<{ from: string; to: string } | null>(null);
  const currentPath = clicked && clicked.from === pathname ? clicked.to : pathname;

  const items: NavItem[] = [
    { href: "/admin", label: "Orders", icon: ClipboardList, match: (p) => p === "/admin" || p.startsWith("/admin/orders") },
    { href: "/admin/products", label: "Inventory", icon: Package, match: (p) => p.startsWith("/admin/products") },
    { href: "/admin/reports", label: "Sales reports", icon: BarChart3, match: (p) => p.startsWith("/admin/reports") },
    ...(isAdmin ? [{ href: "/admin/staff", label: "Staff accounts", icon: Users, match: (p: string) => p.startsWith("/admin/staff") }] : []),
    { href: "/admin/account", label: "My password", icon: KeyRound, match: (p) => p.startsWith("/admin/account") },
  ];

  return (
    <nav className="flex gap-1.5 overflow-x-auto px-3 pb-3 text-sm md:flex-col md:pb-0">
      {items.map(({ href, label, icon: Icon, match }) => {
        const active = match(currentPath);
        return (
          <Link
            key={href}
            href={href}
            prefetch={true}
            onClick={() => setClicked({ from: pathname, to: href })}
            aria-current={active ? "page" : undefined}
            className={`group press flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 whitespace-nowrap transition-all duration-200 ${
              active
                ? "bg-white/15 font-semibold text-gold shadow-xs"
                : "text-white/80 hover:translate-x-1 hover:bg-white/10 hover:text-gold"
            }`}
          >
            <Icon className="size-4 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
            <span>{label}</span>
          </Link>
        );
      })}
      <Link
        href="/"
        className="group press flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 whitespace-nowrap text-white/60 transition-all duration-200 hover:translate-x-1 hover:bg-white/10 hover:text-white"
      >
        <ExternalLink className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        <span>View store</span>
      </Link>
    </nav>
  );
}
