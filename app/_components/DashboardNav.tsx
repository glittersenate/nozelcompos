"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserProfile } from "@/components/user-profile";

/**
 * Horizontal nav row for the dashboard. Lives under the header, above
 * the page content. Uses the same hairline-border visual rhythm as the
 * landing page's MobileMenu so the dashboard and marketing surfaces
 * read as one product.
 *
 * Active item is communicated with `text-foreground`; non-active items
 * stay `text-muted-foreground` and lift to `hover:text-foreground`.
 */
const NAV_LINKS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Connect", href: "/dashboard#connect" },
  { label: "Settings", href: "/dashboard/settings" },
];

export function DashboardNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-4 lg:px-8">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt=""
            width={30}
            height={30}
            priority
            className="h-[30px] w-[30px] saturate-0 opacity-90"
          />
          <span className="text-base font-medium tracking-tight">Nozel</span>
        </Link>

        <nav className="flex items-center gap-6 overflow-x-auto">
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(link.href.split("#")[0]);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  "text-sm transition-colors " +
                  (isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                {link.label}
              </Link>
            );
          })}
          <UserProfile />
        </nav>
      </div>
    </div>
  );
}