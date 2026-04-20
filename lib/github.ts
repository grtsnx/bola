// Client-side GitHub API wrapper. Uses a user-supplied token (fine-grained PAT
// or OAuth token). Everything stays in the browser; the token is sent only in
// the Authorization header to api.github.com.

const API = "https://api.github.com"

export type GitHubUser = {
  login: string
  name: string | null
  avatar_url: string
}

export type GitHubRepo = {
  id: number
  name: string
  full_name: string
  private: boolean
  default_branch: string
  owner: { login: string }
  description: string | null
  updated_at: string
}

export type GitHubBranch = {
  name: string
  commit: { sha: string }
  protected: boolean
}

export type TreeEntry = {
  path: string
  mode: string
  type: "blob" | "tree" | "commit"
  sha: string
  size?: number
  url?: string
}

export type RateLimit = {
  limit: number
  remaining: number
  reset: number
}

class GitHubError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function gh<T>(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; rate: RateLimit | null }> {
  const url = path.startsWith("http") ? path : `${API}${path}`
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  })

  const rate: RateLimit | null =
    res.headers.get("x-ratelimit-limit") !== null
      ? {
          limit: Number(res.headers.get("x-ratelimit-limit")),
          remaining: Number(res.headers.get("x-ratelimit-remaining")),
          reset: Number(res.headers.get("x-ratelimit-reset")),
        }
      : null

  if (!res.ok) {
    let body = ""
    try {
      body = await res.text()
    } catch {}
    throw new GitHubError(
      `GitHub API ${res.status}: ${body.slice(0, 300)}`,
      res.status
    )
  }

  const data = (await res.json()) as T
  return { data, rate }
}

export async function getViewer(token: string) {
  return gh<GitHubUser>(token, "/user")
}

export async function listRepos(token: string) {
  // Sort by most recently pushed, paginate up to 200.
  const perPage = 100
  const all: GitHubRepo[] = []
  let rate: RateLimit | null = null
  for (let page = 1; page <= 2; page++) {
    const { data, rate: r } = await gh<GitHubRepo[]>(
      token,
      `/user/repos?per_page=${perPage}&page=${page}&sort=pushed&affiliation=owner,collaborator,organization_member`
    )
    rate = r
    all.push(...data)
    if (data.length < perPage) break
  }
  return { data: all, rate }
}

export async function listBranches(token: string, fullName: string) {
  return gh<GitHubBranch[]>(token, `/repos/${fullName}/branches?per_page=100`)
}

export async function getTree(
  token: string,
  fullName: string,
  sha: string
): Promise<{ data: TreeEntry[]; truncated: boolean; rate: RateLimit | null }> {
  const { data, rate } = await gh<{ tree: TreeEntry[]; truncated: boolean }>(
    token,
    `/repos/${fullName}/git/trees/${sha}?recursive=1`
  )
  return { data: data.tree, truncated: data.truncated, rate }
}

export async function getBlob(
  token: string,
  fullName: string,
  sha: string
): Promise<{ data: { content: string; encoding: string }; rate: RateLimit | null }> {
  return gh<{ content: string; encoding: string }>(
    token,
    `/repos/${fullName}/git/blobs/${sha}`
  )
}

// --- Classification helpers --------------------------------------------------

const SOURCE_EXTS = [
  ".js", ".jsx", ".ts", ".tsx", ".py", ".go", ".rb", ".java", ".php",
  ".cs", ".rs", ".cpp", ".cc", ".c", ".h", ".hpp", ".vue", ".svelte",
  ".swift", ".kt", ".kts", ".scala", ".sh", ".bash", ".zsh",
  ".sql", ".graphql", ".gql",
  ".yml", ".yaml", ".toml", ".json", ".env",
]

const SKIP_DIRS = [
  "node_modules/", ".git/", "dist/", "build/", ".next/", "out/",
  "vendor/", "target/", "bin/", "obj/", "__pycache__/", ".venv/",
  "venv/", "coverage/", ".cache/", ".turbo/",
]

const SKIP_NAMES = [
  "pnpm-lock.yaml", "package-lock.json", "yarn.lock", "Cargo.lock",
  "composer.lock", "Gemfile.lock", "poetry.lock",
]

const BINARY_EXTS = [
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".svg",
  ".pdf", ".zip", ".gz", ".tar", ".mp4", ".mov", ".mp3", ".wav",
  ".ttf", ".otf", ".woff", ".woff2", ".eot",
]

export function classifyEntry(e: TreeEntry) {
  if (e.type !== "blob") return { include: false, reason: "not-blob" } as const
  const path = e.path
  const lower = path.toLowerCase()
  if (SKIP_DIRS.some((d) => lower.includes(`/${d}`) || lower.startsWith(d))) {
    return { include: false, reason: "skip-dir" } as const
  }
  const base = lower.split("/").pop() ?? lower
  if (SKIP_NAMES.includes(base)) return { include: false, reason: "lock" } as const
  if (BINARY_EXTS.some((ext) => lower.endsWith(ext))) {
    return { include: false, reason: "binary" } as const
  }
  const sourceMatch = SOURCE_EXTS.some((ext) => lower.endsWith(ext)) || base.startsWith(".env")
  if (!sourceMatch) return { include: false, reason: "unknown-ext" } as const
  // Skip oversized files (>200KB) — we cannot reasonably analyze them.
  if (e.size !== undefined && e.size > 200 * 1024) {
    return { include: false, reason: "too-large" } as const
  }
  return { include: true, reason: "ok" } as const
}

export function isSensitivePath(path: string) {
  const lower = path.toLowerCase()
  const base = lower.split("/").pop() ?? lower
  return (
    base.startsWith(".env") ||
    base.endsWith(".pem") ||
    base.endsWith(".key") ||
    base.includes("secret") ||
    base.includes("credential") ||
    base === "config" ||
    base.startsWith("config.")
  )
}

export function decodeBase64Content(content: string) {
  try {
    // GitHub returns base64 with newlines.
    const clean = content.replace(/\n/g, "")
    if (typeof atob !== "undefined") {
      const binary = atob(clean)
      // UTF-8 safe decode
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes)
    }
    return ""
  } catch {
    return ""
  }
}

export function truncateLongFile(source: string, maxLines = 300) {
  const lines = source.split("\n")
  if (lines.length <= maxLines) return source
  const half = Math.floor(maxLines / 2)
  const head = lines.slice(0, half).join("\n")
  const tail = lines.slice(-half).join("\n")
  return `${head}\n\n[... ${lines.length - maxLines} lines truncated ...]\n\n${tail}`
}

export function estimateTokens(chars: number) {
  // Rough heuristic: ~4 chars per token.
  return Math.ceil(chars / 4)
}
