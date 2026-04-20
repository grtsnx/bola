import LZString from "lz-string"
import type { ReportData } from "./storage"

// Serialize a report into a URL-safe compressed string and back. Using the
// encodedURIComponent variant keeps the output safe to stick into a fragment.

export function encodeReport(report: ReportData): string {
  return LZString.compressToEncodedURIComponent(JSON.stringify(report))
}

export function decodeReport(encoded: string): ReportData | null {
  try {
    const raw = LZString.decompressFromEncodedURIComponent(encoded)
    if (!raw) return null
    return JSON.parse(raw) as ReportData
  } catch {
    return null
  }
}
