"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { listBranches, type GitHubBranch } from "@/lib/github"
import { GitBranch, Loader2 } from "lucide-react"

export function BranchSelector({
  token,
  fullName,
  defaultBranch,
  value,
  onSelect,
}: {
  token: string
  fullName: string
  defaultBranch: string
  value: string | null
  onSelect: (branch: GitHubBranch) => void
}) {
  const [branches, setBranches] = useState<GitHubBranch[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setBranches(null)
    setError(null)
    listBranches(token, fullName)
      .then(({ data }) => {
        if (cancelled) return
        setBranches(data)
        if (!value) {
          const preferred = data.find((b) => b.name === defaultBranch) ?? data[0]
          if (preferred) onSelect(preferred)
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : "Failed to load branches.")
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, fullName])

  if (error) {
    return (
      <Card>
        <CardContent className="p-5 text-sm text-destructive">{error}</CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-0">
        {branches === null && (
          <div className="text-muted-foreground flex items-center gap-2 p-5 text-sm">
            <Loader2 className="size-4 animate-spin" /> Loading branches…
          </div>
        )}
        {branches !== null && (
          <ul className="max-h-80 divide-y divide-black/[0.06] overflow-auto dark:divide-white/[0.06]">
            {branches.map((b) => {
              const active = value === b.name
              return (
                <li key={b.name}>
                  <button
                    type="button"
                    onClick={() => onSelect(b)}
                    className={
                      "flex w-full items-center justify-between gap-2 px-5 py-2.5 text-left text-sm transition-colors " +
                      (active ? "bg-muted" : "hover:bg-muted/60")
                    }
                  >
                    <span className="flex items-center gap-2">
                      <GitBranch className="size-3.5 text-muted-foreground" />
                      <span className="font-medium">{b.name}</span>
                      {b.name === defaultBranch && (
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wide">default</span>
                      )}
                    </span>
                    <span className="text-muted-foreground font-mono text-[10px]">
                      {b.commit.sha.slice(0, 7)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
