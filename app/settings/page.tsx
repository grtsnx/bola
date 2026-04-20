"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { storage } from "@/lib/storage"
import { DEFAULT_MODEL, FREE_MODELS } from "@/lib/ai"
import {
  clearEmailJSConfig,
  getEmailJSConfig,
  setEmailJSConfig,
  type EmailJSConfig,
} from "@/lib/email"
import { AlertTriangle, Check, LogOut, Save, Trash2 } from "lucide-react"

export default function SettingsPage() {
  const router = useRouter()
  const [apiKey, setApiKey] = useState("")
  const [model, setModel] = useState<string>(DEFAULT_MODEL)
  const [githubToken, setGithubToken] = useState("")
  const [emailCfg, setEmailCfg] = useState<EmailJSConfig>({
    serviceId: "",
    templateId: "",
    publicKey: "",
  })
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    setApiKey(storage.getOpenRouterKey() ?? "")
    setGithubToken(storage.getGithubToken() ?? "")
    setModel(storage.getModel() ?? DEFAULT_MODEL)
    const cfg = getEmailJSConfig()
    if (cfg) setEmailCfg(cfg)
  }, [])

  function ping(msg: string) {
    setSaved(msg)
    setTimeout(() => setSaved(null), 2000)
  }

  function saveKey() {
    if (!apiKey) return
    storage.setOpenRouterKey(apiKey)
    storage.setModel(model)
    ping("OpenRouter settings saved")
  }
  function clearKey() {
    storage.clearOpenRouterKey()
    storage.clearModel()
    setApiKey("")
    setModel(DEFAULT_MODEL)
    ping("OpenRouter key cleared")
  }
  function saveGithub() {
    if (!githubToken) return
    storage.setGithubToken(githubToken)
    ping("GitHub token saved")
  }
  function clearGithub() {
    storage.clearGithubToken()
    setGithubToken("")
    ping("GitHub token revoked")
  }
  function saveEmail() {
    if (!emailCfg.serviceId || !emailCfg.templateId || !emailCfg.publicKey) return
    setEmailJSConfig(emailCfg)
    ping("EmailJS configured")
  }
  function clearEmail() {
    clearEmailJSConfig()
    setEmailCfg({ serviceId: "", templateId: "", publicKey: "" })
    ping("EmailJS cleared")
  }
  function clearHistory() {
    storage.clearReports()
    ping("Scan history cleared")
  }
  function logout() {
    const ok = confirm(
      "Log out and clear all tokens, API keys, and scan history from this device?"
    )
    if (!ok) return
    storage.wipeAll()
    clearEmailJSConfig()
    router.replace("/")
  }

  return (
    <AppShell>
      <div className="mb-10">
        <h1 className="text-[32px] font-semibold tracking-[-0.02em]">Settings</h1>
        <p className="text-muted-foreground mt-1 text-[15px]">
          Everything is stored only in this browser. Nothing syncs.
        </p>
      </div>

      <div className="grid gap-5">
        <Card>
          <CardHeader>
            <CardTitle>OpenRouter</CardTitle>
            <CardDescription>
              BOLA calls{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                openrouter.ai
              </code>{" "}
              directly from your browser using this key. Free-tier models
              require no billing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="space-y-2">
              <Label htmlFor="or">API key</Label>
              <Input
                id="or"
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-or-v1-…"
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
                        "flex items-start gap-3 rounded-xl border p-3 text-left transition-all " +
                        (active
                          ? "border-foreground/80 bg-foreground/[0.03]"
                          : "border-border hover:border-foreground/30")
                      }
                    >
                      <div
                        className={
                          "mt-0.5 size-4 shrink-0 rounded-full border-2 " +
                          (active ? "border-foreground bg-foreground" : "border-muted-foreground/40")
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-medium">{m.label}</div>
                          <span className="text-muted-foreground rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase">
                            {m.contextK}k · free
                          </span>
                        </div>
                        <div className="text-muted-foreground mt-0.5 text-xs">{m.blurb}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button onClick={saveKey} className="gap-2">
                <Save className="size-4" /> Save
              </Button>
              <Button variant="destructive" onClick={clearKey} className="gap-2">
                <Trash2 className="size-4" /> Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>GitHub token</CardTitle>
            <CardDescription>
              Sent only to{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                api.github.com
              </code>
              . Use a fine-grained PAT with Contents: read and Metadata: read.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <Label htmlFor="ght">Token</Label>
            <Input
              id="ght"
              type="password"
              autoComplete="off"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              placeholder="github_pat_… or ghp_…"
            />
            <div className="flex gap-2">
              <Button onClick={saveGithub} className="gap-2">
                <Save className="size-4" /> Save
              </Button>
              <Button variant="destructive" onClick={clearGithub} className="gap-2">
                <Trash2 className="size-4" /> Revoke
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>EmailJS (optional)</CardTitle>
            <CardDescription>
              Required if you want to email reports from the share modal.
              Template variables: <CodePill>to_email</CodePill>, <CodePill>subject</CodePill>,{" "}
              <CodePill>html_body</CodePill>, <CodePill>repo</CodePill>, <CodePill>branch</CodePill>,{" "}
              <CodePill>share_url</CodePill>, <CodePill>risk_score</CodePill>.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 pt-0 md:grid-cols-3">
            <div>
              <Label htmlFor="sid">Service ID</Label>
              <Input
                id="sid"
                value={emailCfg.serviceId}
                onChange={(e) => setEmailCfg({ ...emailCfg, serviceId: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="tid">Template ID</Label>
              <Input
                id="tid"
                value={emailCfg.templateId}
                onChange={(e) => setEmailCfg({ ...emailCfg, templateId: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="pk">Public key</Label>
              <Input
                id="pk"
                value={emailCfg.publicKey}
                onChange={(e) => setEmailCfg({ ...emailCfg, publicKey: e.target.value })}
              />
            </div>
            <div className="col-span-full flex gap-2">
              <Button onClick={saveEmail} className="gap-2">
                <Save className="size-4" /> Save
              </Button>
              <Button variant="destructive" onClick={clearEmail} className="gap-2">
                <Trash2 className="size-4" /> Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scan history</CardTitle>
            <CardDescription>
              Reports live only in this browser. Clearing is irreversible.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Button variant="destructive" onClick={clearHistory} className="gap-2">
              <Trash2 className="size-4" /> Clear all reports
            </Button>
          </CardContent>
        </Card>

        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-4" /> Log out
            </CardTitle>
            <CardDescription>
              Wipes every BOLA value from localStorage: OpenRouter key, GitHub
              token, model preference, reports, and EmailJS config.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Button variant="destructive" onClick={logout} className="gap-2">
              <LogOut className="size-4" /> Log out & wipe
            </Button>
          </CardContent>
        </Card>
      </div>

      {saved && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-in fade-in slide-in-from-bottom-2 rounded-full bg-foreground text-background px-4 py-2 text-sm shadow-xl">
          <span className="inline-flex items-center gap-2">
            <Check className="size-4" />
            {saved}
          </span>
        </div>
      )}
    </AppShell>
  )
}

function CodePill({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
      {children}
    </code>
  )
}
