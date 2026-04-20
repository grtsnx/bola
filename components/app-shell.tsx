"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { ShieldCheck } from "lucide-react"

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/scan", label: "Scan" },
  { href: "/settings", label: "Settings" },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return (
    <div className="relative min-h-svh">
      <AmbientGlow />
      <header className="sticky top-0 z-20 border-b border-black/[0.06] bg-[color:var(--background)]/75 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.06]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link
            href="/"
            className="group flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <div className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background transition-transform group-hover:rotate-[8deg]">
              <ShieldCheck className="size-4" />
            </div>
            <span>BOLA</span>
            <span className="text-muted-foreground hidden font-normal md:inline">
              · Security scanner
            </span>
          </Link>
          <nav className="flex items-center gap-1 rounded-full border border-black/[0.05] bg-background/70 p-0.5 shadow-sm backdrop-blur-md dark:border-white/[0.06]">
            {NAV.map((item) => {
              const active = pathname?.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-foreground text-background shadow-sm"
                      : "text-foreground/70 hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-5 py-10 md:py-14">{children}</main>
    </div>
  )
}

function AmbientGlow() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="absolute -top-40 right-[-10%] size-[600px] rounded-full opacity-60 blur-[120px]"
        style={{
          background:
            "radial-gradient(closest-side, rgba(10,132,255,0.18), transparent)",
        }}
      />
      <div
        className="absolute -bottom-40 left-[-10%] size-[600px] rounded-full opacity-50 blur-[140px]"
        style={{
          background:
            "radial-gradient(closest-side, rgba(255,59,48,0.14), transparent)",
        }}
      />
    </div>
  )
}
