"use client"

import { useEffect, useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { listRepos, type GitHubRepo, type RateLimit } from "@/lib/github"
import { formatDistanceFromNow } from "@/lib/time"
import { Lock, Loader2, Search } from "lucide-react"

export function RepoSelector({
  token,
  onSelect,
  onRate,
}: {
  token: string
  onSelect: (repo: GitHubRepo) => void
  onRate?: (rate: RateLimit | null) => void
}) {
  const [repos, setRepos] = useState<GitHubRepo[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  useEffect(() => {
    let cancelled = false
    listRepos(token)
      .then(({ data, rate }) => {
        if (cancelled) return
        setRepos(data)
        onRate?.(rate)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : "Failed to load repos.")
      })
    return () => {
      cancelled = true
    }
  }, [token, onRate])

  const filtered = useMemo(() => {
    if (!repos) return []
    const q = query.trim().toLowerCase()
    if (!q) return repos
    return repos.filter((r) => r.full_name.toLowerCase().includes(q))
  }, [repos, query])

  if (error) {
    return (
      <Card>
        <CardContent className="p-5 text-sm text-destructive">{error}</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          className="pl-9"
          placeholder="Search your repositories"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <Card>
        <CardContent className="p-0">
          {repos === null && (
            <div className="text-muted-foreground flex items-center gap-2 p-5 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading repositories…
            </div>
          )}
          {repos !== null && (
            <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              {filtered.slice(0, 200).map((repo) => (
                <li key={repo.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(repo)}
                    className="hover:bg-muted/60 flex w-full items-center gap-3 px-5 py-3 text-left transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{repo.full_name}</span>
                        {repo.private && <Lock className="text-muted-foreground size-3" />}
                      </div>
                      {repo.description && (
                        <div className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
                          {repo.description}
                        </div>
                      )}
                    </div>
                    <div className="text-muted-foreground shrink-0 text-xs">
                      updated {formatDistanceFromNow(repo.updated_at)}
                    </div>
                  </button>
                </li>
              ))}
              {filtered.length === 0 && (
                <li className="text-muted-foreground p-5 text-sm">No repositories match.</li>
              )}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
