"use client"

import { Card, CardContent } from "@/components/ui/card"
import { SEVERITY_COLORS, riskColor } from "@/lib/severity"
import { RiskScoreRing } from "./RiskScoreRing"
import type { ReportData } from "@/lib/storage"
import { formatDate } from "@/lib/time"

export function ReportHeader({
  report,
  repo,
  branch,
  createdAt,
}: {
  report: ReportData
  repo?: string
  branch?: string
  createdAt?: number
}) {
  const t = report.summary.total_findings
  const color = riskColor(report.summary.risk_score)

  return (
    <Card className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          background: `radial-gradient(600px 260px at 0% 0%, ${color}, transparent 60%)`,
        }}
      />
      <CardContent className="relative flex flex-col items-center gap-8 p-7 md:flex-row md:items-start md:gap-10 md:p-9">
        <RiskScoreRing score={report.summary.risk_score} size={176} stroke={14} />
        <div className="min-w-0 flex-1 space-y-5">
          <div>
            {repo && (
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium tracking-[0.14em] uppercase">
                <span className="truncate normal-case font-semibold tracking-normal text-foreground">
                  {repo}
                </span>
                {branch && (
                  <>
                    <span>·</span>
                    <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] normal-case tracking-normal">
                      {branch}
                    </code>
                  </>
                )}
                {createdAt && (
                  <>
                    <span>·</span>
                    <span className="normal-case tracking-normal">{formatDate(createdAt)}</span>
                  </>
                )}
              </div>
            )}
            <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.02em]">
              Security audit complete.
            </h1>
          </div>
          <p className="text-muted-foreground text-[15px] leading-relaxed">
            {report.summary.overview}
          </p>
          <div className="flex flex-wrap gap-2">
            <Pill label="Critical" count={t.critical} color={SEVERITY_COLORS.critical} />
            <Pill label="High" count={t.high} color={SEVERITY_COLORS.high} />
            <Pill label="Medium" count={t.medium} color={SEVERITY_COLORS.medium} />
            <Pill label="Low" count={t.low} color={SEVERITY_COLORS.low} />
            <Pill label="Info" count={t.info} color={SEVERITY_COLORS.info} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function Pill({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div
      className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase"
      style={{
        backgroundColor: `${color}1a`,
        color,
        boxShadow: `inset 0 0 0 1px ${color}40`,
      }}
    >
      <span className="tabular-nums">{count}</span>
      <span>{label}</span>
    </div>
  )
}
