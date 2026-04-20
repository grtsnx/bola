"use client"

import { useEffect, useRef, useState } from "react"
import { riskColor } from "@/lib/severity"

export function RiskScoreRing({
  score,
  size = 160,
  stroke = 12,
  label = "Risk score",
}: {
  score: number
  size?: number
  stroke?: number
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const color = riskColor(clamped)

  const [animated, setAnimated] = useState(0)
  const raf = useRef<number | null>(null)

  useEffect(() => {
    let start: number | null = null
    const duration = 900
    const from = animated
    const to = clamped
    function tick(ts: number) {
      if (start === null) start = ts
      const t = Math.min(1, (ts - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setAnimated(from + (to - from) * eased)
      if (t < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clamped])

  const offset = circumference - (animated / 100) * circumference

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeOpacity={0.08}
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke 300ms ease" }}
        />
      </svg>
      <div
        className="pointer-events-none -mt-[calc(50%+1rem)] flex flex-col items-center"
        style={{ height: size / 2 }}
      >
        <div
          className="font-semibold tracking-tight tabular-nums"
          style={{ fontSize: size * 0.28, color }}
        >
          {Math.round(animated)}
        </div>
        <div className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {label}
        </div>
      </div>
      <div className="h-6" />
    </div>
  )
}
