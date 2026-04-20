import DOMPurify from "dompurify"

// Sanitize strings before rendering as HTML. We primarily render code and text
// with React's default escaping, but when we need to display inline snippets
// that preserve whitespace and highlight, we pass them through here first.

export function sanitizeHTML(dirty: string) {
  if (typeof window === "undefined") return dirty
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: ["span", "br", "b", "i", "em", "strong", "code", "pre"],
    ALLOWED_ATTR: ["class"],
  })
}

// Safe display of code-ish text: strips control chars and caps the length so a
// hostile blob cannot push the page out.
export function safeCodeText(src: string, maxChars = 8_000) {
  const stripped = src.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  return stripped.length > maxChars
    ? stripped.slice(0, maxChars) + "\n… (truncated)"
    : stripped
}
