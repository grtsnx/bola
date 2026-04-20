// Typed localStorage wrappers. Everything is scoped to the origin and never
// synced externally. Keys are namespaced + intentionally opaque.

const NS = "bola:v1"

const K = {
  githubToken: `${NS}:gh_t`,
  openrouterKey: `${NS}:or_k`,
  model: `${NS}:model`,
  reports: `${NS}:reports`,
  theme: `${NS}:theme`,
} as const

export type Severity = "critical" | "high" | "medium" | "low" | "info"

export type Vulnerability = {
  id: string
  title: string
  severity: Severity
  affected_component: string
  file: string
  line: string
  code_snippet: string
  description: string
  exploitation_scenario: string
  impact: string
  recommendation: string
  fixed_code_example: string
}

export type AttackChain = {
  title: string
  steps: string[]
  combined_severity: "critical" | "high" | "medium"
  outcome: string
}

export type ReportData = {
  threat_model: {
    attacker_profiles: string[]
    entry_points: string[]
    sensitive_assets: string[]
  }
  summary: {
    overview: string
    risk_score: number
    total_findings: {
      critical: number
      high: number
      medium: number
      low: number
      info: number
    }
  }
  vulnerabilities: Vulnerability[]
  attack_chains: AttackChain[]
  secure_design_recommendations: string[]
}

export type SavedReport = {
  id: string
  repo: string
  branch: string
  createdAt: number
  report: ReportData
}

function isBrowser() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined"
}

function readJSON<T>(key: string): T | null {
  if (!isBrowser()) return null
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJSON(key: string, value: unknown) {
  if (!isBrowser()) return
  localStorage.setItem(key, JSON.stringify(value))
}

export const storage = {
  getGithubToken(): string | null {
    if (!isBrowser()) return null
    return localStorage.getItem(K.githubToken)
  },
  setGithubToken(t: string) {
    if (!isBrowser()) return
    localStorage.setItem(K.githubToken, t)
  },
  clearGithubToken() {
    if (!isBrowser()) return
    localStorage.removeItem(K.githubToken)
  },

  getOpenRouterKey(): string | null {
    if (!isBrowser()) return null
    return localStorage.getItem(K.openrouterKey)
  },
  setOpenRouterKey(k: string) {
    if (!isBrowser()) return
    localStorage.setItem(K.openrouterKey, k)
  },
  clearOpenRouterKey() {
    if (!isBrowser()) return
    localStorage.removeItem(K.openrouterKey)
  },

  getModel(): string | null {
    if (!isBrowser()) return null
    return localStorage.getItem(K.model)
  },
  setModel(m: string) {
    if (!isBrowser()) return
    localStorage.setItem(K.model, m)
  },
  clearModel() {
    if (!isBrowser()) return
    localStorage.removeItem(K.model)
  },

  listReports(): SavedReport[] {
    return readJSON<SavedReport[]>(K.reports) ?? []
  },
  saveReport(r: SavedReport) {
    const all = storage.listReports()
    const next = [r, ...all.filter((x) => x.id !== r.id)].slice(0, 50)
    writeJSON(K.reports, next)
  },
  getReport(id: string): SavedReport | null {
    return storage.listReports().find((r) => r.id === id) ?? null
  },
  deleteReport(id: string) {
    const next = storage.listReports().filter((r) => r.id !== id)
    writeJSON(K.reports, next)
  },
  clearReports() {
    if (!isBrowser()) return
    localStorage.removeItem(K.reports)
  },

  wipeAll() {
    if (!isBrowser()) return
    Object.values(K).forEach((key) => localStorage.removeItem(key))
  },
}
