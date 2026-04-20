"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { encodeReport } from "@/lib/compress"
import { getEmailJSConfig, sendReportEmail } from "@/lib/email"
import type { ReportData } from "@/lib/storage"
import { Check, Copy, Loader2, Mail, Settings2, X } from "lucide-react"

export function ShareModal({
  report,
  repo,
  branch,
  onClose,
}: {
  report: ReportData
  repo: string
  branch: string
  onClose: () => void
}) {
  const [emails, setEmails] = useState("")
  const [sending, setSending] = useState(false)
  const [sentOk, setSentOk] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const shareUrl = buildShareUrl(report)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setError("Clipboard copy failed — you can select the URL manually below.")
    }
  }

  async function sendEmails() {
    setError(null)
    const cfg = getEmailJSConfig()
    if (!cfg) {
      setError("EmailJS isn't configured. Add your service/template/public key in Settings.")
      return
    }
    const addresses = emails
      .split(",")
      .map((e) => e.trim())
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    if (addresses.length === 0) {
      setError("Enter at least one valid email address.")
      return
    }
    setSending(true)
    try {
      for (const to of addresses) {
        await sendReportEmail({ config: cfg, to, repo, branch, shareUrl, report })
      }
      setSentOk(true)
      setTimeout(() => setSentOk(false), 2500)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send email.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <Card className="w-full max-w-lg">
        <CardContent className="p-6">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Share report</h2>
              <p className="text-muted-foreground text-sm">
                The full report is encoded into the URL fragment — no server,
                no database. Anyone with the link sees the same report.
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
              <X className="size-4" />
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Shareable link</Label>
            <div className="flex gap-2">
              <Input readOnly value={shareUrl} className="font-mono text-xs" />
              <Button onClick={copyLink} variant="outline">
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="text-muted-foreground text-xs">
              Length: {shareUrl.length.toLocaleString()} chars. Some mail
              clients truncate very long URLs — email the summary instead for
              those recipients.
            </p>
          </div>

          <div className="mt-6 space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="emails">Email developers</Label>
              <a
                href="/settings"
                className="text-muted-foreground inline-flex items-center gap-1 text-xs underline-offset-4 hover:underline"
              >
                <Settings2 className="size-3" /> Configure EmailJS
              </a>
            </div>
            <Input
              id="emails"
              placeholder="alice@team.com, bob@team.com"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <Button onClick={sendEmails} disabled={sending}>
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
                {sending ? "Sending…" : "Send summary"}
              </Button>
              {sentOk && (
                <span className="text-sm text-emerald-600 flex items-center gap-1">
                  <Check className="size-4" /> Sent
                </span>
              )}
            </div>
            <p className="text-muted-foreground text-xs">
              Uses EmailJS from your browser. Recipients get an HTML summary
              plus the share link.
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function buildShareUrl(report: ReportData) {
  const encoded = encodeReport(report)
  if (typeof window === "undefined") return `/report#${encoded}`
  return `${window.location.origin}/report#${encoded}`
}
