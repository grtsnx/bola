import * as React from "react"
import { cn } from "@/lib/utils"
import type { Severity } from "@/lib/storage"
import { SEVERITY_COLORS } from "@/lib/severity"

export function Badge({
  children,
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        "bg-muted text-foreground/80",
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const color = SEVERITY_COLORS[severity]
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase"
      style={{
        backgroundColor: `${color}1a`,
        color,
        border: `1px solid ${color}55`,
      }}
    >
      {severity}
    </span>
  )
}
