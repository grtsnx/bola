"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ReportHeader } from "@/components/ReportHeader"
import { ThreatModelCard } from "@/components/ThreatModelCard"
import { VulnerabilityCard } from "@/components/VulnerabilityCard"
import { AttackChainCard } from "@/components/AttackChainCard"
import { ShareModal } from "@/components/ShareModal"
import { decodeReport } from "@/lib/compress"
import { storage, type ReportData, type SavedReport } from "@/lib/storage"
import { SEVERITY_ORDER, severityRank } from "@/lib/severity"
import type { Severity } from "@/lib/storage"
import { Lightbulb, Share2, ShieldCheck } from "lucide-react"

export default function ReportPage() {
  return (
    <Suspense fallback={null}>
      <ReportView />
    </Suspense>
  )
}

function ReportView() {
  const params = useSearchParams()
  const id = params.get("id")
  const [loaded, setLoaded] = useState<{
    report: ReportData
    saved: SavedReport | null
  } | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [filter, setFilter] = useState<Severity | "all">("all")

  useEffect(() => {
    if (id) {
      const saved = storage.getReport(id)
      if (saved) {
        setLoaded({ report: saved.report, saved })
        return
      }
      setNotFound(true)
      return
    }
    if (typeof window !== "undefined" && window.location.hash.length > 1) {
      const encoded = window.location.hash.slice(1)
      const decoded = decodeReport(encoded)
      if (decoded) {
        setLoaded({ report: decoded, saved: null })
        return
      }
      setNotFound(true)
      return
    }
    setNotFound(true)
  }, [id])

  const sortedVulns = useMemo(() => {
    if (!loaded) return []
    return loaded.report.vulnerabilities
      .slice()
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))
  }, [loaded])

  const filteredVulns = useMemo(() => {
    if (filter === "all") return sortedVulns
    return sortedVulns.filter((v) => v.severity === filter)
  }, [sortedVulns, filter])

  if (notFound) {
    return (
      <AppShell>
        <Card>
          <CardContent className="p-8 text-center">
            <div className="text-lg font-semibold">Report not found</div>
            <p className="text-muted-foreground mt-1 text-sm">
              The link may be malformed, or the report was cleared from this
              device.
            </p>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  if (!loaded) {
    return (
      <AppShell>
        <div className="text-muted-foreground text-sm">Loading report…</div>
      </AppShell>
    )
  }

  const { report, saved } = loaded
  const repo = saved?.repo ?? "Shared report"
  const branch = saved?.branch ?? ""

  return (
    <AppShell>
      <div className="mb-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4" />
          Audit complete
        </div>
        <Button onClick={() => setShowShare(true)}>
          <Share2 className="size-4" /> Share
        </Button>
      </div>

      <div className="space-y-6">
        <ReportHeader
          report={report}
          repo={repo}
          branch={branch}
          createdAt={saved?.createdAt}
        />

        <ThreatModelCard model={report.threat_model} />

        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.01em]">Findings</h2>
              <p className="text-muted-foreground text-xs">
                Expand any finding to see exploitation steps and the suggested fix.
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")} label={`All (${report.vulnerabilities.length})`} />
              {SEVERITY_ORDER.map((sev) => (
                <FilterChip
                  key={sev}
                  active={filter === sev}
                  onClick={() => setFilter(sev)}
                  label={`${sev} (${report.summary.total_findings[sev]})`}
                />
              ))}
            </div>
          </div>
          {filteredVulns.length === 0 ? (
            <Card>
              <CardContent className="text-muted-foreground p-6 text-sm">
                No findings in this filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredVulns.map((v) => (
                <VulnerabilityCard key={v.id} v={v} />
              ))}
            </div>
          )}
        </section>

        {report.attack_chains.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-[-0.01em]">Attack chains</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {report.attack_chains.map((c, i) => (
                <AttackChainCard key={i} chain={c} />
              ))}
            </div>
          </section>
        )}

        {report.secure_design_recommendations.length > 0 && (
          <Card>
            <CardContent className="p-5">
              <div className="mb-3 flex items-center gap-2">
                <Lightbulb className="size-4" />
                <h2 className="text-base font-semibold tracking-[-0.01em]">
                  Secure design recommendations
                </h2>
              </div>
              <ul className="space-y-2 text-sm">
                {report.secure_design_recommendations.map((rec, i) => (
                  <li key={i} className="flex gap-2 leading-relaxed">
                    <span className="text-muted-foreground mt-1 size-1.5 shrink-0 rounded-full bg-current" />
                    {rec}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {showShare && (
        <ShareModal
          report={report}
          repo={repo}
          branch={branch}
          onClose={() => setShowShare(false)}
        />
      )}
    </AppShell>
  )
}

function FilterChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-full px-3 py-1 text-xs font-medium tracking-wide uppercase transition-colors " +
        (active
          ? "bg-foreground text-background"
          : "bg-muted text-muted-foreground hover:text-foreground")
      }
    >
      {label}
    </button>
  )
}
