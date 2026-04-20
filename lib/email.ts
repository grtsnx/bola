import emailjs from "@emailjs/browser"
import type { ReportData } from "./storage"

// EmailJS is configured client-side. The user must supply their own:
//   - service ID
//   - template ID
//   - public key
// We keep these in localStorage under a namespaced key. They are not secrets
// per EmailJS's model (the public key is safe to expose), but we still scope
// them to the origin and never transmit elsewhere.

const CFG_KEY = "bola:v1:emailjs"

export type EmailJSConfig = {
  serviceId: string
  templateId: string
  publicKey: string
}

export function getEmailJSConfig(): EmailJSConfig | null {
  if (typeof localStorage === "undefined") return null
  const raw = localStorage.getItem(CFG_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as EmailJSConfig
  } catch {
    return null
  }
}

export function setEmailJSConfig(cfg: EmailJSConfig) {
  if (typeof localStorage === "undefined") return
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg))
}

export function clearEmailJSConfig() {
  if (typeof localStorage === "undefined") return
  localStorage.removeItem(CFG_KEY)
}

export function buildReportHTML(opts: {
  repo: string
  branch: string
  shareUrl: string
  report: ReportData
}) {
  const { repo, branch, shareUrl, report } = opts
  const t = report.summary.total_findings
  const severityRow = (label: string, count: number, color: string) =>
    `<tr><td style="padding:4px 10px;color:${color};font-weight:600;">${label}</td><td style="padding:4px 10px;">${count}</td></tr>`

  const topFindings = report.vulnerabilities
    .slice()
    .sort((a, b) => severityWeight(b.severity) - severityWeight(a.severity))
    .slice(0, 5)
    .map(
      (v) =>
        `<li style="margin-bottom:10px;"><strong>${escapeHTML(v.title)}</strong> <span style="color:#8e8e93;">(${v.severity})</span><br/><span style="color:#555;">${escapeHTML(v.file)}:${escapeHTML(v.line)}</span><br/><span>${escapeHTML(v.description.slice(0, 240))}</span></li>`
    )
    .join("")

  return `
  <div style="font-family:-apple-system,'SF Pro Display',Inter,Arial,sans-serif;color:#111;max-width:640px;margin:0 auto;">
    <h2 style="margin:0 0 6px 0;">BOLA Security Report</h2>
    <p style="color:#555;margin:0 0 16px 0;">${escapeHTML(repo)} · ${escapeHTML(branch)}</p>
    <p><strong>Risk score:</strong> ${report.summary.risk_score}/100</p>
    <table style="border-collapse:collapse;margin-bottom:16px;">
      ${severityRow("Critical", t.critical, "#ff3b30")}
      ${severityRow("High", t.high, "#ff9500")}
      ${severityRow("Medium", t.medium, "#ffcc00")}
      ${severityRow("Low", t.low, "#34aadc")}
      ${severityRow("Info", t.info, "#8e8e93")}
    </table>
    <p>${escapeHTML(report.summary.overview)}</p>
    <h3>Top findings</h3>
    <ol>${topFindings}</ol>
    <p><a href="${shareUrl}" style="color:#0a84ff;">Open the full interactive report →</a></p>
    <p style="color:#8e8e93;font-size:12px;margin-top:24px;">Sent from BOLA. This report was generated locally and shared via a URL fragment — no server stored the contents.</p>
  </div>`
}

function severityWeight(s: string) {
  return { critical: 4, high: 3, medium: 2, low: 1, info: 0 }[s] ?? 0
}

function escapeHTML(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export async function sendReportEmail(opts: {
  config: EmailJSConfig
  to: string
  repo: string
  branch: string
  shareUrl: string
  report: ReportData
}) {
  const { config, to, repo, branch, shareUrl, report } = opts
  const html = buildReportHTML({ repo, branch, shareUrl, report })
  // Template variables the user is expected to configure in EmailJS:
  //   {{to_email}}, {{subject}}, {{html_body}}, {{repo}}, {{branch}}, {{share_url}}, {{risk_score}}
  return emailjs.send(
    config.serviceId,
    config.templateId,
    {
      to_email: to,
      subject: `BOLA security report — ${repo} (${branch})`,
      html_body: html,
      repo,
      branch,
      share_url: shareUrl,
      risk_score: String(report.summary.risk_score),
    },
    { publicKey: config.publicKey }
  )
}
