"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

export type ScanLogEntry =
  | { kind: "info"; message: string; at: number }
  | { kind: "batch-start"; batch: number; files: string[]; at: number }
  | { kind: "batch-done"; batch: number; findings: number; at: number }
  | { kind: "batch-error"; batch: number; message: string; at: number }

export function ScanProgress({
  log,
  totalBatches,
  completedBatches,
  className,
}: {
  log: ScanLogEntry[]
  totalBatches: number
  completedBatches: number
  className?: string
}) {
  const pct =
    totalBatches === 0 ? 0 : Math.round((completedBatches / totalBatches) * 100)
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Scanning…</span>
          <span className="text-muted-foreground tabular-nums">
            {completedBatches}/{totalBatches} batches · {pct}%
          </span>
        </div>
        <Progress value={pct} />
        <div className="relative mt-3 max-h-72 overflow-auto rounded-xl bg-black/90 p-4 font-mono text-xs leading-relaxed text-emerald-200 shadow-inner dark:bg-black/80">
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0,transparent_2px,rgba(255,255,255,0.03)_2px,rgba(255,255,255,0.03)_3px)]" />
          <div className="relative">
            {log.length === 0 && (
              <div className="text-emerald-200/40">$ waiting for first batch…</div>
            )}
            {log.map((entry, i) => (
              <LogRow key={i} entry={entry} />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function LogRow({ entry }: { entry: ScanLogEntry }) {
  const ts = new Date(entry.at).toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
  switch (entry.kind) {
    case "info":
      return (
        <div>
          <span className="text-emerald-200/50">[{ts}]</span>{" "}
          <span className="text-emerald-200/90">{entry.message}</span>
        </div>
      )
    case "batch-start":
      return (
        <div className="space-y-0.5">
          <div>
            <span className="text-emerald-200/50">[{ts}]</span>{" "}
            <span className="text-cyan-300">→ batch {entry.batch + 1}</span>{" "}
            <span className="text-emerald-200/60">
              ({entry.files.length} files)
            </span>
          </div>
          {entry.files.slice(0, 5).map((f) => (
            <div key={f} className="pl-5 text-emerald-200/50">
              {f}
            </div>
          ))}
          {entry.files.length > 5 && (
            <div className="pl-5 text-emerald-200/40">
              …and {entry.files.length - 5} more
            </div>
          )}
        </div>
      )
    case "batch-done":
      return (
        <div>
          <span className="text-emerald-200/50">[{ts}]</span>{" "}
          <span className="text-emerald-300">✓ batch {entry.batch + 1}</span>{" "}
          <span className="text-emerald-200/60">
            · {entry.findings} findings
          </span>
        </div>
      )
    case "batch-error":
      return (
        <div>
          <span className="text-emerald-200/50">[{ts}]</span>{" "}
          <span className="text-red-400">✗ batch {entry.batch + 1}</span>{" "}
          <span className="text-red-300/80">{entry.message}</span>
        </div>
      )
  }
}
