"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { SEVERITY_COLORS, riskColor } from "@/lib/severity"
import { storage, type SavedReport } from "@/lib/storage"
import { formatDistanceFromNow } from "@/lib/time"
import { ArrowUpRight, Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react"

export default function DashboardPage() {
  const router = useRouter()
  const [reports, setReports] = useState<SavedReport[] | null>(null)

  useEffect(() => {
    if (!storage.getOpenRouterKey() || !storage.getGithubToken()) {
      router.replace("/")
      return
    }
    setReports(storage.listReports())
  }, [router])

  function remove(id: string) {
    storage.deleteReport(id)
    setReports(storage.listReports())
  }

  const stats = useMemo(() => {
    if (!reports) return null
    const totals = reports.reduce(
      (acc, r) => ({
        critical: acc.critical + r.report.summary.total_findings.critical,
        high: acc.high + r.report.summary.total_findings.high,
        medium: acc.medium + r.report.summary.total_findings.medium,
        low: acc.low + r.report.summary.total_findings.low,
        info: acc.info + r.report.summary.total_findings.info,
      }),
      { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
    )
    const findings =
      totals.critical + totals.high + totals.medium + totals.low + totals.info
    const avg = reports.length
      ? Math.round(
          reports.reduce((n, r) => n + r.report.summary.risk_score, 0) /
            reports.length
        )
      : 0
    return { totals, findings, avg }
  }, [reports])

  return (
    <AppShell>
      <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-foreground/[0.04] px-3 py-1 text-xs font-medium text-foreground/70 ring-1 ring-inset ring-foreground/10">
            <ShieldCheck className="size-3.5" />
            Dashboard
          </div>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.05] tracking-[-0.02em]">
            Your scans, safe and local.
          </h1>
          <p className="text-muted-foreground mt-1.5 text-[15px]">
            History lives on this device only. Nothing syncs.
          </p>
        </div>
        <Link href="/scan">
          <Button size="lg" className="gap-2">
            <Plus className="size-4" /> New scan
          </Button>
        </Link>
      </div>

      {reports === null && (
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </div>
      )}

      {reports !== null && reports.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <ShieldCheck className="size-6 text-muted-foreground" />
            </div>
            <div className="mt-4 text-base font-semibold">No scans yet</div>
            <p className="text-muted-foreground mt-1 max-w-sm text-sm">
              Run your first scan to populate this dashboard with a full
              vulnerability report.
            </p>
            <Link href="/scan">
              <Button className="mt-6 gap-2">
                <Plus className="size-4" /> Start first scan
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {reports !== null && reports.length > 0 && stats && (
        <>
          <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Scans" value={reports.length.toLocaleString()} />
            <StatCard
              label="Findings"
              value={stats.findings.toLocaleString()}
              accent={stats.totals.critical + stats.totals.high > 0 ? "#ff3b30" : undefined}
            />
            <StatCard
              label="Avg risk"
              value={`${stats.avg}`}
              accent={riskColor(stats.avg)}
            />
            <StatCard
              label="Critical"
              value={stats.totals.critical.toLocaleString()}
              accent={stats.totals.critical > 0 ? "#ff3b30" : undefined}
            />
          </div>

          <div className="space-y-3">
            {reports.map((r) => (
              <Card
                key={r.id}
                className="group transition-all hover:shadow-[0_6px_24px_rgba(0,0,0,0.08)] hover:-translate-y-[1px] dark:hover:shadow-[0_6px_28px_rgba(0,0,0,0.5)]"
              >
                <CardContent className="flex items-center gap-4 p-5">
                  <RiskBubble score={r.report.summary.risk_score} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/report?id=${r.id}`} className="block">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[15px] font-semibold tracking-tight">
                          {r.repo}
                        </span>
                        <ArrowUpRight className="text-muted-foreground size-3.5 -translate-x-0.5 translate-y-0.5 opacity-0 transition-all group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100" />
                      </div>
                      <div className="text-muted-foreground mt-0.5 text-xs">
                        <code className="font-mono">{r.branch}</code> ·{" "}
                        {formatDistanceFromNow(r.createdAt)}
                      </div>
                    </Link>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {(["critical", "high", "medium", "low", "info"] as const).map((sev) => {
                        const count = r.report.summary.total_findings[sev]
                        if (!count) return null
                        return (
                          <span
                            key={sev}
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                            style={{
                              backgroundColor: `${SEVERITY_COLORS[sev]}1a`,
                              color: SEVERITY_COLORS[sev],
                            }}
                          >
                            {count} {sev}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link href={`/report?id=${r.id}`}>
                      <Button size="sm" variant="outline">
                        Open
                      </Button>
                    </Link>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => remove(r.id)}
                      aria-label="Delete scan"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </AppShell>
  )
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string
  value: string
  accent?: string
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-muted-foreground text-[11px] font-medium tracking-[0.12em] uppercase">
          {label}
        </div>
        <div
          className="mt-1 text-[28px] font-semibold tracking-[-0.02em] tabular-nums"
          style={accent ? { color: accent } : undefined}
        >
          {value}
        </div>
      </CardContent>
    </Card>
  )
}

function RiskBubble({ score }: { score: number }) {
  const color = riskColor(score)
  return (
    <div
      className="flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums"
      style={{
        color,
        backgroundColor: `${color}1f`,
        boxShadow: `inset 0 0 0 1px ${color}55`,
      }}
    >
      {Math.round(score)}
    </div>
  )
}
