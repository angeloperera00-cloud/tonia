"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell, Home, Salad, Settings } from "lucide-react";
import { Brand } from "./brand";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/allenamenti", label: "Allenamenti", icon: Dumbbell },
  { href: "/alimentazione", label: "Alimentazione", icon: Salad },
  { href: "/impostazioni", label: "Impostazioni", icon: Settings },
] as const;

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

/** Editors and previews use the full phone screen: no bottom bar, their own top bar. */
const isFocusRoute = (pathname: string) => /^\/(allenamenti|alimentazione)\/[^/]+/.test(pathname);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const focus = isFocusRoute(pathname);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className={cn("sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75", focus && "max-md:hidden")}>
        <div className="mx-auto flex h-[68px] w-full max-w-[1120px] items-center gap-4 px-4 pt-[env(safe-area-inset-top)] sm:px-6">
          <Link href="/" className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/40" aria-label="TONIA · Home">
            <Brand compact />
          </Link>
          <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Menu principale">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-xl px-3.5 text-[14.5px] font-medium transition-colors",
                    active ? "bg-pale text-forest" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <item.icon className="size-[18px]" /> {item.label}
                </Link>
              );
            })}
          </nav>
          <Link
            href="/impostazioni"
            className={cn("ml-auto grid size-11 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden", isActive(pathname, "/impostazioni") && "text-forest")}
            aria-label="Impostazioni"
          >
            <Settings className="size-[22px]" />
          </Link>
        </div>
      </header>

      <main className={cn("mx-auto flex w-full max-w-[1120px] flex-1 flex-col px-4 pt-5 sm:px-6 md:pt-8", focus ? "pb-10" : "pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-12")}>{children}</main>

      {!focus && (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
          aria-label="Menu principale"
        >
          <div className="mx-auto grid max-w-lg grid-cols-4">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-[62px] flex-col items-center justify-center gap-1 text-[11.5px] font-medium transition-colors", active ? "text-primary" : "text-muted-foreground")}
                >
                  <item.icon className={cn("size-[22px]", active && "stroke-[2.3]")} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

/** Page title row used by the main pages. */
export function PageHeader({ title, description, action }: { title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] leading-tight font-bold tracking-tight md:text-[32px]">{title}</h1>
        {description && <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
