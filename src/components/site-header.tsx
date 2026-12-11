"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, LayoutDashboard, Mail, Send } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/", label: "Огляд", icon: LayoutDashboard, exact: true },
  { href: "/compose", label: "Розсилка", icon: Send, exact: false },
  { href: "/journal", label: "Журнал", icon: Inbox, exact: false },
] as const;

/** Sticky translucent top bar: brand, route navigation with active state, live health pill, theme toggle. */
export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:shadow-ring"
          aria-label="Mailer — на головну"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[0.875rem] bg-gradient-to-br from-[#3b82f6] to-[#2563eb] text-white shadow-[0_1px_2px_rgba(16,24,40,0.12),inset_0_1px_0_rgba(255,255,255,0.25)]">
            <Mail className="size-5" aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-[17px] font-semibold tracking-tight text-ink">Mailer</span>
            <span className="hidden text-xs text-ink-3 sm:block">модуль розсилки · імітація</span>
          </span>
        </Link>

        <nav aria-label="Розділи">
          <ul className="flex items-center gap-1 rounded-full border border-line bg-surface-2/70 p-1">
            {NAV.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    aria-label={label}
                    className={cn(
                      "flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium transition duration-200 ease-out-quart sm:px-4",
                      "focus-visible:outline-none focus-visible:shadow-ring",
                      active ? "bg-surface text-ink shadow-soft" : "text-ink-2 hover:bg-surface/60 hover:text-ink",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
