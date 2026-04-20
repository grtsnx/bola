"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { RepoSelector } from "@/components/RepoSelector"
import { BranchSelector } from "@/components/BranchSelector"
import { ScanProgress, type ScanLogEntry } from "@/components/ScanProgress"
import {
  classifyEntry,
  decodeBase64Content,
  estimateTokens,
  getBlob,
  getTree,
  isSensitivePath,
  truncateLongFile,
  type GitHubBranch,
  type GitHubRepo,
  type RateLimit,
} from "@/lib/github"
import { DEFAULT_MODEL, runScan, type BatchFile } from "@/lib/ai"
import { storage, type ReportData } from "@/lib/storage"
import { AlertTriangle, ArrowLeft, Gauge, Play, Square } from "lucide-react"

type Phase = "pick-repo" | "pick-branch" | "prepare" | "scanning" | "error"

export default function ScanPage() {
  const router = useRouter()
  const [token, setToken] = useState<string | null>(null)
  const [apiKey, setApiKey] = useState<string | null>(null)
  const [model, setModel] = useState<string>(DEFAULT_MODEL)

  const [phase, setPhase] = useState<Phase>("pick-repo")
  const [repo, setRepo] = useState<GitHubRepo | null>(null)
  const [branch, setBranch] = useState<GitHubBranch | null>(null)
  const [rate, setRate] = useState<RateLimit | null>(null)

  const [files, setFiles] = useState<BatchFile[] | null>(null)
  const [sensitiveHits, setSensitiveHits] = useState<string[]>([])
  const [preparing, setPreparing] = useState(false)
  const [skipped, setSkipped] = useState(0)

  const [log, setLog] = useState<ScanLogEntry[]>([])
  const [completedBatches, setCompletedBatches] = useState(0)
  const [totalBatches, setTotalBatches] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const t = storage.getGithubToken()
    const k = storage.getOpenRouterKey()
    const m = storage.getModel() ?? DEFAULT_MODEL
    if (!t || !k) {
      router.replace("/")
      return
    }
    setToken(t)
    setApiKey(k)
    setModel(m)
  }, [router])

  function pushLog(entry: ScanLogEntry) {
    setLog((l) => [...l, entry])
  }

  async function preparePreview(r: GitHubRepo, b: GitHubBranch) {
    setPreparing(true)
    setFiles(null)
    setError(null)
    setSensitiveHits([])
    try {
      const { data: tree, truncated } = await getTree(token!, r.full_name, b.commit.sha)
      if (truncated) {
        pushLog({
          kind: "info",
          message: "Note: GitHub truncated the tree — scanning a subset.",
          at: Date.now(),
        })
      }
      const included: typeof tree = []
      let skippedCount = 0
      for (const entry of tree) {
        const c = classifyEntry(entry)
        if (c.include) included.push(entry)
        else if (c.reason !== "not-blob") skippedCount++
      }
      setSkipped(skippedCount)
      const sensitives = included.filter((e) => isSensitivePath(e.path)).map((e) => e.path)
      setSensitiveHits(sensitives)
      // Just precompute count for now; defer actual blob fetches until user clicks scan.
      setFiles(included.map((e) => ({ path: e.path, content: `__sha:${e.sha}` })))
      setPhase("prepare")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to read repository tree.")
      setPhase("error")
    } finally {
      setPreparing(false)
    }
  }

  async function startScan() {
    if (!repo || !branch || !files || !token || !apiKey) return
    setPhase("scanning")
    setError(null)
    setLog([])
    setCompletedBatches(0)
    setTotalBatches(0)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      pushLog({ kind: "info", message: "Fetching file contents…", at: Date.now() })
      const fetched: BatchFile[] = []
      for (const f of files) {
        if (controller.signal.aborted) throw new Error("Aborted.")
        const sha = f.content.slice("__sha:".length)
        try {
          const { data } = await getBlob(token, repo.full_name, sha)
          if (data.encoding !== "base64") continue
          const decoded = decodeBase64Content(data.content)
          if (!decoded) continue
          fetched.push({ path: f.path, content: truncateLongFile(decoded) })
        } catch {
          pushLog({
            kind: "info",
            message: `skip: ${f.path} (fetch failed)`,
            at: Date.now(),
          })
        }
      }

      if (fetched.length === 0) throw new Error("No source files fetched.")

      const batchCount = Math.ceil(fetched.length / 12)
      setTotalBatches(batchCount)
      pushLog({
        kind: "info",
        message: `Analyzing ${fetched.length} files in ${batchCount} batches…`,
        at: Date.now(),
      })

      const report: ReportData = await runScan({
        apiKey,
        model,
        files: fetched,
        batchSize: 12,
        signal: controller.signal,
        onProgress: (e) => {
          if (e.kind === "batch-start") {
            pushLog({
              kind: "batch-start",
              batch: e.batch,
              files: e.files,
              at: Date.now(),
            })
          } else if (e.kind === "batch-done") {
            setCompletedBatches((n) => n + 1)
            pushLog({
              kind: "batch-done",
              batch: e.batch,
              findings: e.findings,
              at: Date.now(),
            })
          } else if (e.kind === "batch-error") {
            setCompletedBatches((n) => n + 1)
            pushLog({
              kind: "batch-error",
              batch: e.batch,
              message: e.message,
              at: Date.now(),
            })
          } else {
            pushLog({ kind: "info", message: e.message, at: Date.now() })
          }
        },
      })

      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      storage.saveReport({
        id,
        repo: repo.full_name,
        branch: branch.name,
        createdAt: Date.now(),
        report,
      })
      router.push(`/report?id=${id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed.")
      setPhase("error")
    }
  }

  function cancel() {
    abortRef.current?.abort()
    setPhase("prepare")
  }

  const totalBytes = files
    ? files.length * 4_000 // rough preview-only estimate; actual bytes known after fetch
    : 0
  const estTokens = useMemo(() => estimateTokens(totalBytes), [totalBytes])

  if (!token || !apiKey) return null

  return (
    <AppShell>
      <div className="mb-8 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          {phase !== "pick-repo" && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="mt-1"
              aria-label="Back"
              onClick={() => {
                if (phase === "scanning") return
                if (phase === "prepare" || phase === "error") {
                  setPhase("pick-branch")
                } else if (phase === "pick-branch") {
                  setPhase("pick-repo")
                  setRepo(null)
                  setBranch(null)
                }
              }}
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}
          <div>
            <div className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase">
              {phaseLabel(phase)}
            </div>
            <h1 className="mt-1 text-[30px] font-semibold tracking-[-0.02em]">
              {phaseTitle(phase)}
            </h1>
            {rate && (
              <p className="text-muted-foreground mt-1.5 flex items-center gap-1.5 text-xs">
                <Gauge className="size-3" />
                GitHub API: {rate.remaining}/{rate.limit} requests remaining
              </p>
            )}
          </div>
        </div>
        <PhaseStepper phase={phase} />
      </div>

      {phase === "pick-repo" && (
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Pick a repository to audit.
          </p>
          <RepoSelector
            token={token}
            onRate={setRate}
            onSelect={(r) => {
              setRepo(r)
              setPhase("pick-branch")
            }}
          />
        </div>
      )}

      {phase === "pick-branch" && repo && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-5">
              <div className="text-muted-foreground text-xs uppercase tracking-wide">Repository</div>
              <div className="mt-1 font-medium">{repo.full_name}</div>
            </CardContent>
          </Card>
          <p className="text-muted-foreground text-sm">Pick a branch.</p>
          <BranchSelector
            token={token}
            fullName={repo.full_name}
            defaultBranch={repo.default_branch}
            value={branch?.name ?? null}
            onSelect={(b) => setBranch(b)}
          />
          <div className="flex justify-end">
            <Button
              disabled={!branch || preparing}
              onClick={() => branch && preparePreview(repo, branch)}
            >
              {preparing ? "Reading tree…" : "Preview files"}
            </Button>
          </div>
        </div>
      )}

      {phase === "prepare" && repo && branch && files && (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid gap-4 p-5 md:grid-cols-3">
              <Meta label="Repo" value={repo.full_name} />
              <Meta label="Branch" value={branch.name} mono />
              <Meta label="Commit" value={branch.commit.sha.slice(0, 7)} mono />
              <Meta label="Source files" value={files.length.toLocaleString()} />
              <Meta label="Skipped" value={skipped.toLocaleString()} />
              <Meta label="Est. tokens" value={`~${(estTokens / 1000).toFixed(1)}k`} />
            </CardContent>
          </Card>

          {sensitiveHits.length > 0 && (
            <Card className="border-amber-500/40 bg-amber-500/5">
              <CardContent className="p-5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-amber-900 dark:text-amber-300">
                      Sensitive files detected
                    </div>
                    <p className="text-muted-foreground mt-1 text-sm">
                      These files look like they could hold secrets. If you
                      continue, their contents will be sent to Google&apos;s
                      Gemini API.
                    </p>
                    <ul className="mt-3 space-y-1 font-mono text-xs">
                      {sensitiveHits.slice(0, 10).map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                      {sensitiveHits.length > 10 && (
                        <li className="text-muted-foreground">
                          …and {sensitiveHits.length - 10} more
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex items-center justify-between">
            <p className="text-muted-foreground text-xs">
              The scan sends code to Google Gemini. Review sensitive files before proceeding.
            </p>
            <Button onClick={startScan} disabled={files.length === 0}>
              <Play className="size-4" />
              Start scan
            </Button>
          </div>
        </div>
      )}

      {phase === "scanning" && (
        <div className="space-y-4">
          <ScanProgress
            log={log}
            totalBatches={totalBatches}
            completedBatches={completedBatches}
          />
          <div className="flex justify-end">
            <Button variant="destructive" onClick={cancel}>
              <Square className="size-4" /> Cancel
            </Button>
          </div>
        </div>
      )}

      {phase === "error" && (
        <Card>
          <CardContent className="p-5">
            <div className="flex items-start gap-2 text-sm">
              <AlertTriangle className="mt-0.5 size-4 text-destructive" />
              <div>
                <div className="font-medium text-destructive">Scan failed</div>
                <div className="text-muted-foreground mt-1">{error}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </AppShell>
  )
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-muted-foreground text-[11px] font-medium uppercase tracking-wider">
        {label}
      </div>
      <div className={"mt-0.5 text-sm " + (mono ? "font-mono" : "font-medium")}>
        {value}
      </div>
    </div>
  )
}

function phaseLabel(phase: Phase) {
  switch (phase) {
    case "pick-repo":
      return "Step 1 of 3"
    case "pick-branch":
      return "Step 2 of 3"
    case "prepare":
      return "Step 3 of 3"
    case "scanning":
      return "Live"
    case "error":
      return "Error"
  }
}

function phaseTitle(phase: Phase) {
  switch (phase) {
    case "pick-repo":
      return "Pick a repository"
    case "pick-branch":
      return "Pick a branch"
    case "prepare":
      return "Review & start"
    case "scanning":
      return "Scanning…"
    case "error":
      return "Scan failed"
  }
}

function PhaseStepper({ phase }: { phase: Phase }) {
  const order: Phase[] = ["pick-repo", "pick-branch", "prepare", "scanning"]
  const activeIndex = order.indexOf(phase === "error" ? "prepare" : phase)
  return (
    <div className="hidden items-center gap-1.5 rounded-full border border-border bg-background/70 p-1 shadow-sm backdrop-blur-md md:flex">
      {["Repo", "Branch", "Review", "Scan"].map((label, i) => {
        const done = i < activeIndex
        const active = i === activeIndex
        return (
          <div
            key={label}
            className={
              "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors " +
              (active
                ? "bg-foreground text-background"
                : done
                  ? "text-foreground/80"
                  : "text-muted-foreground/60")
            }
          >
            <span
              className={
                "size-1.5 rounded-full " +
                (active
                  ? "bg-background"
                  : done
                    ? "bg-emerald-500"
                    : "bg-muted-foreground/30")
              }
            />
            {label}
          </div>
        )
      })}
    </div>
  )
}
