import type { Severity } from "./storage"

export const SEVERITY_COLORS: Record<Severity, string> = {
  critical: "#ff3b30",
  high: "#ff9500",
  medium: "#ffcc00",
  low: "#34aadc",
  info: "#8e8e93",
}

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"]

export function severityRank(s: Severity) {
  return { critical: 4, high: 3, medium: 2, low: 1, info: 0 }[s]
}

// Interpolate red → yellow → green along the risk range.
export function riskColor(score: number) {
  const clamped = Math.max(0, Math.min(100, score))
  if (clamped >= 70) return "#ff3b30"
  if (clamped >= 45) return "#ff9500"
  if (clamped >= 25) return "#ffcc00"
  if (clamped >= 10) return "#34aadc"
  return "#30d158"
}
