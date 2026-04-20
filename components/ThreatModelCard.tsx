import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, Target, KeyRound } from "lucide-react"
import type { ReportData } from "@/lib/storage"

export function ThreatModelCard({ model }: { model: ReportData["threat_model"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Threat model</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 pt-0 md:grid-cols-3">
        <Column
          icon={<Users className="size-4" />}
          title="Attacker profiles"
          items={model.attacker_profiles}
        />
        <Column
          icon={<Target className="size-4" />}
          title="Entry points"
          items={model.entry_points}
        />
        <Column
          icon={<KeyRound className="size-4" />}
          title="Sensitive assets"
          items={model.sensitive_assets}
        />
      </CardContent>
    </Card>
  )
}

function Column({ icon, title, items }: { icon: React.ReactNode; title: string; items: string[] }) {
  return (
    <div>
      <div className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide">
        {icon}
        {title}
      </div>
      {items.length === 0 ? (
        <div className="text-muted-foreground text-sm">None identified.</div>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
