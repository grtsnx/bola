"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { OnboardingFlow } from "@/components/OnboardingFlow"
import { storage } from "@/lib/storage"

export default function Page() {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const hasKey = storage.getOpenRouterKey()
    const hasToken = storage.getGithubToken()
    if (hasKey && hasToken) {
      router.replace("/dashboard")
    } else {
      setReady(true)
    }
  }, [router])

  if (!ready) return null
  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden px-5 py-14">
      <BackgroundGlow />
      <Grain />
      <OnboardingFlow />
    </div>
  )
}

function BackgroundGlow() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10"
      style={{
        background:
          "radial-gradient(900px 520px at 82% -10%, rgba(10,132,255,0.16), transparent 60%), radial-gradient(700px 460px at 4% 110%, rgba(255,59,48,0.10), transparent 60%)",
      }}
    />
  )
}

function Grain() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 opacity-[0.035] mix-blend-overlay"
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
      }}
    />
  )
}
