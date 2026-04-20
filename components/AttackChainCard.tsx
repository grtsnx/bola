import { Card, CardContent } from "@/components/ui/card"
import { SEVERITY_COLORS } from "@/lib/severity"
import type { AttackChain } from "@/lib/storage"
import { Flame } from "lucide-react"

export function AttackChainCard({ chain }: { chain: AttackChain }) {
  const color = SEVERITY_COLORS[chain.combined_severity]
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2">
          <div
            className="flex size-8 items-center justify-center rounded-full"
            style={{ backgroundColor: `${color}20`, color }}
          >
            <Flame className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-muted-foreground text-[11px] uppercase tracking-wider">
              Attack chain · <span style={{ color }}>{chain.combined_severity}</span>
            </div>
            <div className="font-medium tracking-tight">{chain.title}</div>
          </div>
        </div>

        <ol className="mt-4 space-y-2.5">
          {chain.steps.map((step, i) => (
            <li key={i} className="flex gap-3 text-sm leading-relaxed">
              <span className="bg-muted text-foreground/70 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 rounded-xl border border-black/[0.06] bg-muted/60 p-3 text-sm dark:border-white/[0.06]">
          <span className="text-muted-foreground text-[11px] font-medium uppercase tracking-wider">
            Outcome
          </span>
          <div className="mt-1">{chain.outcome}</div>
        </div>
      </CardContent>
    </Card>
  )
}
