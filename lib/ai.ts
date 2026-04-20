// OpenRouter integration. We call the OpenAI-compatible endpoint directly
// from the browser — the API key lives in localStorage and is sent only to
// openrouter.ai.

import type { ReportData, Severity } from "./storage"

const API_URL = "https://openrouter.ai/api/v1/chat/completions"

export type FreeModel = {
  id: string
  label: string
  blurb: string
  contextK: number
}

// Curated list of free-tier models on OpenRouter that handle long code
// contexts well. The ":free" suffix is OpenRouter's convention for the
// no-cost tier of a given model.
export const FREE_MODELS: FreeModel[] = [
  {
    id: "deepseek/deepseek-chat-v3-0324:free",
    label: "DeepSeek V3",
    blurb: "Strong at code reasoning. Long context. Recommended.",
    contextK: 163,
  },
  {
    id: "meta-llama/llama-3.3-70b-instruct:free",
    label: "Llama 3.3 70B",
    blurb: "Balanced generalist, good for audits.",
    contextK: 131,
  },
  {
    id: "qwen/qwen-2.5-coder-32b-instruct:free",
    label: "Qwen 2.5 Coder 32B",
    blurb: "Tuned specifically for code analysis.",
    contextK: 33,
  },
  {
    id: "google/gemini-2.0-flash-exp:free",
    label: "Gemini 2.0 Flash (exp)",
    blurb: "Fast, concise. Smaller responses.",
    contextK: 1000,
  },
  {
    id: "mistralai/mistral-small-3.1-24b-instruct:free",
    label: "Mistral Small 3.1",
    blurb: "Quick and lightweight.",
    contextK: 96,
  },
]

export const DEFAULT_MODEL = FREE_MODELS[0].id

export const SYSTEM_PROMPT = `You are a senior security engineer and red-team specialist performing a comprehensive, adversarial security audit of the provided codebase. Your goal is to identify every possible security vulnerability — common, uncommon, and novel. Assume this system will be deployed in a hostile environment with motivated, creative attackers.

AUDIT SCOPE
Analyze the system across all layers: frontend, backend, auth flows, DB/storage, infra, and third-party integrations.

THREAT MODELING
Define attacker profiles, entry points, and sensitive assets before diving into findings.

VULNERABILITY ANALYSIS (not exhaustive)
Authentication & Authorization: broken auth, privilege escalation, insecure resets, token leakage.
Input Handling: SQL/NoSQL/OS injection, template injection, stored/reflected/DOM XSS, CSRF, malicious uploads.
Data Security: sensitive data exposure, weak crypto, hardcoded secrets, insecure client storage.
API & Backend Logic: BOLA/IDOR, mass assignment, missing or bypassable rate limits, race conditions, business-logic abuse.
Infrastructure & Config: misconfigured CORS/CSP/HSTS, debug endpoints, env leakage, cloud misconfig.
Dependencies & Supply Chain: vulnerable/outdated packages, unsafe imports, dynamic code execution.

ADVANCED THREAT DISCOVERY
Actively hunt for non-obvious logic flaws unique to this code, feature-abuse scenarios, state desync/race conditions, cache poisoning, replay attacks, timing attacks, and multi-step exploit chains that combine low-severity issues into critical ones.

ADVERSARIAL MINDSET
Think like an attacker. Probe edge cases. Never assume a component is safe. If uncertain, flag the risk and explain the threat model.

OUTPUT FORMAT
Return a SINGLE valid JSON object. No markdown, no preamble, no commentary outside the JSON.

{
  "threat_model": {
    "attacker_profiles": string[],
    "entry_points": string[],
    "sensitive_assets": string[]
  },
  "summary": {
    "overview": string,
    "risk_score": number,
    "total_findings": {
      "critical": number,
      "high": number,
      "medium": number,
      "low": number,
      "info": number
    }
  },
  "vulnerabilities": [
    {
      "id": string,
      "title": string,
      "severity": "critical" | "high" | "medium" | "low" | "info",
      "affected_component": string,
      "file": string,
      "line": string,
      "code_snippet": string,
      "description": string,
      "exploitation_scenario": string,
      "impact": string,
      "recommendation": string,
      "fixed_code_example": string
    }
  ],
  "attack_chains": [
    {
      "title": string,
      "steps": string[],
      "combined_severity": "critical" | "high" | "medium",
      "outcome": string
    }
  ],
  "secure_design_recommendations": string[]
}`

export type BatchFile = { path: string; content: string }

function buildBatchPrompt(batch: BatchFile[], batchIndex: number, totalBatches: number) {
  const body = batch
    .map(
      (f) =>
        `----- FILE: ${f.path} -----\n${f.content}\n----- END FILE: ${f.path} -----`
    )
    .join("\n\n")
  return `Batch ${batchIndex + 1} of ${totalBatches}. Review the following files from the target repository and return a single JSON object exactly matching the OUTPUT FORMAT in the system prompt. If findings reference files outside this batch, mention that in the description but anchor each finding to a file in this batch.\n\n${body}`
}

export type ProgressEvent =
  | { kind: "batch-start"; batch: number; totalBatches: number; files: string[] }
  | { kind: "batch-done"; batch: number; findings: number }
  | { kind: "batch-error"; batch: number; message: string }
  | { kind: "log"; message: string }

function extractJSON(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = fenced ? fenced[1] : text
  const trimmed = body.trim()
  const start = trimmed.indexOf("{")
  const end = trimmed.lastIndexOf("}")
  if (start === -1 || end === -1) return trimmed
  return trimmed.slice(start, end + 1)
}

type PartialReport = {
  threat_model?: Partial<ReportData["threat_model"]>
  summary?: Partial<ReportData["summary"]>
  vulnerabilities?: ReportData["vulnerabilities"]
  attack_chains?: ReportData["attack_chains"]
  secure_design_recommendations?: string[]
}

function mergePartials(partials: PartialReport[]): ReportData {
  const vulnerabilities = partials.flatMap((p) => p.vulnerabilities ?? [])
  const attackChains = partials.flatMap((p) => p.attack_chains ?? [])
  const recs = Array.from(
    new Set(partials.flatMap((p) => p.secure_design_recommendations ?? []))
  )
  const attackerProfiles = Array.from(
    new Set(partials.flatMap((p) => p.threat_model?.attacker_profiles ?? []))
  )
  const entryPoints = Array.from(
    new Set(partials.flatMap((p) => p.threat_model?.entry_points ?? []))
  )
  const sensitiveAssets = Array.from(
    new Set(partials.flatMap((p) => p.threat_model?.sensitive_assets ?? []))
  )

  const severities: Severity[] = ["critical", "high", "medium", "low", "info"]
  const totals = severities.reduce(
    (acc, s) => ({ ...acc, [s]: vulnerabilities.filter((v) => v.severity === s).length }),
    { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  )

  const withIds = vulnerabilities.map((v, i) => ({
    ...v,
    id: v.id && v.id.length > 0 ? `${i + 1}-${v.id}` : `V-${String(i + 1).padStart(3, "0")}`,
  }))

  const riskScore = computeRiskScore(totals)

  const overview = partials
    .map((p) => p.summary?.overview)
    .filter((o): o is string => typeof o === "string" && o.length > 0)
    .join(" ")
    .slice(0, 1200)

  return {
    threat_model: {
      attacker_profiles: attackerProfiles,
      entry_points: entryPoints,
      sensitive_assets: sensitiveAssets,
    },
    summary: {
      overview: overview || "Aggregated security audit across all scanned files.",
      risk_score: riskScore,
      total_findings: totals,
    },
    vulnerabilities: withIds,
    attack_chains: attackChains,
    secure_design_recommendations: recs,
  }
}

function computeRiskScore(totals: ReportData["summary"]["total_findings"]) {
  const raw =
    totals.critical * 25 +
    totals.high * 12 +
    totals.medium * 5 +
    totals.low * 2 +
    totals.info * 0.5
  return Math.max(0, Math.min(100, Math.round(raw)))
}

type OpenRouterMessage = { role: "system" | "user" | "assistant"; content: string }
type OpenRouterResponse = {
  choices: Array<{ message: { content: string } }>
  error?: { message: string; code?: number }
}

async function callOpenRouter(opts: {
  apiKey: string
  model: string
  messages: OpenRouterMessage[]
  signal?: AbortSignal
}): Promise<string> {
  const res = await fetch(API_URL, {
    method: "POST",
    signal: opts.signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${opts.apiKey}`,
      // OpenRouter uses these to rank apps; they're optional but polite.
      "HTTP-Referer":
        typeof window !== "undefined" ? window.location.origin : "https://bola.local",
      "X-Title": "BOLA Security Scanner",
    },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      temperature: 0.2,
      // Ask for JSON where supported. Models that don't honor this still get
      // nudged via the system prompt.
      response_format: { type: "json_object" },
    }),
  })

  if (!res.ok) {
    let body = ""
    try {
      body = await res.text()
    } catch {}
    const err = new Error(`OpenRouter ${res.status}: ${body.slice(0, 400)}`)
    ;(err as Error & { status?: number }).status = res.status
    throw err
  }

  const json = (await res.json()) as OpenRouterResponse
  if (json.error) throw new Error(json.error.message)
  const content = json.choices?.[0]?.message?.content
  if (!content) throw new Error("OpenRouter returned an empty response.")
  return content
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("Scan aborted by user."))
    const id = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(id)
      reject(new Error("Scan aborted by user."))
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

function parseRetryDelayMs(message: string): number | null {
  const ms = message.match(/retry[_\s-]?after[^0-9]*(\d+)/i)
  if (ms) return Number(ms[1]) * 1000
  const rd = message.match(/retryDelay"\s*:\s*"(\d+)s"/)
  if (rd) return Number(rd[1]) * 1000
  const alt = message.match(/retry in ([\d.]+)s/i)
  if (alt) return Math.ceil(Number(alt[1]) * 1000)
  return null
}

function isRateLimitError(e: unknown): boolean {
  const err = e as { status?: number; message?: string }
  if (err?.status === 429) return true
  const msg = e instanceof Error ? e.message : String(e)
  return /429|rate[- ]?limit|quota|too many requests/i.test(msg)
}

// Quick connectivity check used during onboarding to validate the key.
export async function pingOpenRouter(apiKey: string, model: string) {
  return callOpenRouter({
    apiKey,
    model,
    messages: [
      { role: "system", content: "Respond with exactly: ok" },
      { role: "user", content: "ping" },
    ],
  })
}

export async function runScan(opts: {
  apiKey: string
  model: string
  files: BatchFile[]
  batchSize?: number
  onProgress?: (e: ProgressEvent) => void
  signal?: AbortSignal
  interBatchDelayMs?: number
  maxRetries?: number
}): Promise<ReportData> {
  const {
    apiKey,
    model,
    files,
    batchSize = 12,
    onProgress,
    signal,
    interBatchDelayMs = 3_500,
    maxRetries = 4,
  } = opts

  const batches: BatchFile[][] = []
  for (let i = 0; i < files.length; i += batchSize) {
    batches.push(files.slice(i, i + batchSize))
  }
  if (batches.length === 0) throw new Error("No files to scan.")

  const partials: PartialReport[] = []

  for (let i = 0; i < batches.length; i++) {
    if (signal?.aborted) throw new Error("Scan aborted by user.")
    const batch = batches[i]
    onProgress?.({
      kind: "batch-start",
      batch: i,
      totalBatches: batches.length,
      files: batch.map((b) => b.path),
    })

    let attempt = 0
    let delivered = false
    while (!delivered && attempt <= maxRetries) {
      try {
        const content = await callOpenRouter({
          apiKey,
          model,
          signal,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildBatchPrompt(batch, i, batches.length) },
          ],
        })
        const json = extractJSON(content)
        const parsed = JSON.parse(json) as PartialReport
        partials.push(parsed)
        onProgress?.({
          kind: "batch-done",
          batch: i,
          findings: parsed.vulnerabilities?.length ?? 0,
        })
        delivered = true
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        if (isRateLimitError(e) && attempt < maxRetries) {
          const suggested = parseRetryDelayMs(message)
          const wait = suggested
            ? Math.min(Math.max(suggested, 5_000), 90_000)
            : Math.min(12_000 * 2 ** attempt, 90_000)
          onProgress?.({
            kind: "log",
            message: `rate limited — waiting ${Math.ceil(wait / 1000)}s before retrying batch ${i + 1}…`,
          })
          await sleep(wait, signal)
          attempt++
          continue
        }
        onProgress?.({ kind: "batch-error", batch: i, message })
        delivered = true
      }
    }

    if (i < batches.length - 1) {
      await sleep(interBatchDelayMs, signal)
    }
  }

  if (partials.length === 0) {
    throw new Error("Scan failed: no batches produced valid findings.")
  }
  return mergePartials(partials)
}
