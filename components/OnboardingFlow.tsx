"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { storage } from "@/lib/storage"
import { getViewer } from "@/lib/github"
import { DEFAULT_MODEL, FREE_MODELS, pingOpenRouter } from "@/lib/ai"
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react"

type Step = "intro" | "key" | "github" | "done"

export function OnboardingFlow() {
  const router = useRouter()
  const [step, setStep] = useState<Step>("intro")
  const [apiKey, setApiKey] = useState("")
  const [model, setModel] = useState<string>(DEFAULT_MODEL)
  const [githubToken, setGithubToken] = useState("")
  const [testingKey, setTestingKey] = useState(false)
  const [testingGithub, setTestingGithub] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ghUser, setGhUser] = useState<string | null>(null)

  async function saveKey() {
    setError(null)
    if (!apiKey.startsWith("sk-or-") || apiKey.length < 20) {
      setError("That doesn't look like an OpenRouter key. It should start with 'sk-or-'.")
      return
    }
    setTestingKey(true)
    try {
      await pingOpenRouter(apiKey, model)
      storage.setOpenRouterKey(apiKey)
      storage.setModel(model)
      setStep("github")
    } catch (e) {
      setError(e instanceof Error ? e.message : "OpenRouter rejected the key.")
    } finally {
      setTestingKey(false)
    }
  }

  async function saveGithub() {
    setError(null)
    if (!githubToken || githubToken.length < 20) {
      setError("Paste a valid GitHub token.")
      return
    }
    setTestingGithub(true)
    try {
      const { data } = await getViewer(githubToken)
      storage.setGithubToken(githubToken)
      setGhUser(data.login)
      setStep("done")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Token rejected by GitHub.")
    } finally {
      setTestingGithub(false)
    }
  }

  return (
    <Card className="w-full max-w-xl overflow-hidden">
      <CardContent className="p-0">
        <StepBar step={step} />
        <div className="p-7 md:p-8">
          {step === "intro" && (
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-foreground/[0.04] px-3 py-1 text-xs font-medium text-foreground/70 ring-1 ring-inset ring-foreground/10">
                <ShieldCheck className="size-3.5" /> No servers. No tracking.
              </div>
              <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[32px]">
                Scan any GitHub repo for security issues in minutes.
              </h1>
              <p className="text-muted-foreground text-[15px] leading-relaxed">
                BOLA runs entirely in your browser. Your keys stay in
                <code className="mx-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[12px]">localStorage</code>
                and are only sent directly to OpenRouter and GitHub.
              </p>

              <div className="grid gap-2.5">
                <Bullet icon={<Sparkles className="size-4" />} title="Free LLMs via OpenRouter">
                  DeepSeek, Llama 3.3, Qwen Coder — no billing required.
                </Bullet>
                <Bullet icon={<Zap className="size-4" />} title="Batched, adversarial audit">
                  Threat model, findings with fix diffs, and attack chains.
                </Bullet>
                <Bullet icon={<ShieldCheck className="size-4" />} title="Share without a backend">
                  Reports serialize into the URL fragment.
                </Bullet>
              </div>

              <Button size="lg" className="group mt-2 gap-2" onClick={() => setStep("key")}>
                Get started
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </div>
          )}

          {step === "key" && (
            <div className="space-y-5">
              <StepHeader
                index={1}
                total={2}
                icon={<KeyRound className="size-4" />}
                title="Connect OpenRouter"
                subtitle="Gives BOLA access to free LLMs like DeepSeek and Llama 3.3."
              />
              <p className="text-muted-foreground text-sm leading-relaxed">
                Create a free account at{" "}
                <a
                  className="text-foreground underline-offset-4 hover:underline"
                  href="https://openrouter.ai/keys"
                  target="_blank"
                  rel="noreferrer"
                >
                  openrouter.ai/keys
                  <ExternalLink className="mb-0.5 ml-0.5 inline size-3" />
                </a>
                . The key stays on your device and is sent only to{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[12px]">
                  openrouter.ai
                </code>
                .
              </p>

              <div className="space-y-2">
                <Label htmlFor="or-key">OpenRouter API key</Label>
                <Input
                  id="or-key"
                  type="password"
                  autoComplete="off"
                  placeholder="sk-or-v1-…"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Model</Label>
                <div className="grid gap-2">
                  {FREE_MODELS.map((m) => {
                    const active = m.id === model
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => setModel(m.id)}
                        className={
                          "group relative flex items-start gap-3 rounded-xl border p-3 text-left transition-all " +
                          (active
                            ? "border-foreground/80 bg-foreground/[0.03] shadow-[0_0_0_4px_rgba(0,0,0,0.03)] dark:shadow-[0_0_0_4px_rgba(255,255,255,0.03)]"
                            : "border-border hover:border-foreground/30")
                        }
                      >
                        <div
                          className={
                            "mt-0.5 size-4 shrink-0 rounded-full border-2 transition-colors " +
                            (active ? "border-foreground bg-foreground" : "border-muted-foreground/40")
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-sm font-medium">{m.label}</div>
                            <span className="text-muted-foreground rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase">
                              {m.contextK}k ctx · free
                            </span>
                          </div>
                          <div className="text-muted-foreground mt-0.5 text-xs">{m.blurb}</div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {error && <ErrorNote message={error} />}
              <div className="flex gap-2 pt-1">
                <Button variant="ghost" onClick={() => setStep("intro")}>
                  Back
                </Button>
                <Button onClick={saveKey} disabled={testingKey} className="gap-2">
                  {testingKey && <Loader2 className="size-4 animate-spin" />}
                  {testingKey ? "Verifying…" : "Verify & continue"}
                </Button>
              </div>
            </div>
          )}

          {step === "github" && (
            <div className="space-y-5">
              <StepHeader
                index={2}
                total={2}
                icon={<GithubMark className="size-4" />}
                title="Connect GitHub"
                subtitle="Lets BOLA read the repos you choose to scan."
              />
              <p className="text-muted-foreground text-sm leading-relaxed">
                A fine-grained personal access token works best. Grant
                read-only access to <strong>Contents</strong> &{" "}
                <strong>Metadata</strong> on the repos you want to scan.
              </p>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                Requested scope: <strong>Contents: read</strong> and{" "}
                <strong>Metadata: read</strong>. Token stays in your browser,
                sent only to <code>api.github.com</code>.
              </div>
              <div className="space-y-2">
                <Label htmlFor="gh-token">GitHub token</Label>
                <Input
                  id="gh-token"
                  type="password"
                  autoComplete="off"
                  placeholder="github_pat_… or ghp_…"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  Create one at{" "}
                  <a
                    className="underline-offset-4 hover:underline"
                    target="_blank"
                    rel="noreferrer"
                    href="https://github.com/settings/personal-access-tokens/new"
                  >
                    github.com/settings/personal-access-tokens
                  </a>
                  .
                </p>
              </div>
              {error && <ErrorNote message={error} />}
              <div className="flex gap-2 pt-1">
                <Button variant="ghost" onClick={() => setStep("key")}>
                  Back
                </Button>
                <Button onClick={saveGithub} disabled={testingGithub} className="gap-2">
                  {testingGithub && <Loader2 className="size-4 animate-spin" />}
                  {testingGithub ? "Verifying…" : "Verify & continue"}
                </Button>
              </div>
            </div>
          )}

          {step === "done" && (
            <div className="space-y-5">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 ring-8 ring-emerald-500/5">
                <Check className="size-7" strokeWidth={2.5} />
              </div>
              <div className="text-center">
                <h2 className="text-2xl font-semibold tracking-[-0.01em]">
                  You&apos;re set.
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  Connected as <strong className="text-foreground">{ghUser}</strong> · model{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                    {model.split("/").pop()}
                  </code>
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button onClick={() => router.push("/scan")}>Start a scan</Button>
                <Button variant="outline" onClick={() => router.push("/dashboard")}>
                  View dashboard
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Bullet({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-muted/40 p-3">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-background ring-1 ring-inset ring-foreground/10">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-muted-foreground text-xs leading-relaxed">{children}</div>
      </div>
    </div>
  )
}

function StepBar({ step }: { step: Step }) {
  const indices: Record<Step, number> = { intro: 0, key: 1, github: 2, done: 3 }
  const pct = (indices[step] / 3) * 100
  return (
    <div className="relative h-1 w-full bg-muted">
      <div
        className="absolute inset-y-0 left-0 bg-foreground transition-[width] duration-500 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function StepHeader({
  index,
  total,
  icon,
  title,
  subtitle,
}: {
  index: number
  total: number
  icon: React.ReactNode
  title: string
  subtitle?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex size-9 items-center justify-center rounded-full bg-foreground text-background ring-4 ring-foreground/5">
        {icon}
      </div>
      <div>
        <div className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase">
          Step {index} of {total}
        </div>
        <div className="mt-0.5 text-xl font-semibold tracking-[-0.01em]">{title}</div>
        {subtitle && (
          <div className="text-muted-foreground mt-0.5 text-sm">{subtitle}</div>
        )}
      </div>
    </div>
  )
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/[0.06] p-3 text-sm text-destructive">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span className="leading-relaxed">{message}</span>
    </div>
  )
}

function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.35.95.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 2.9-.39c.99 0 1.98.13 2.9.39 2.21-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.05.78 2.12v3.15c0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}
