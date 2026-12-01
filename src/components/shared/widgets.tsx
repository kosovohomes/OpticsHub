'use client'

import { useI18n } from '@/lib/i18n/provider'
import type { DictKey } from '@/lib/i18n/dictionaries'

export function EmptyState({ icon, title, k, action }: { icon?: React.ReactNode; title?: string; k?: DictKey; action?: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
      {icon && <div className="text-muted-foreground/60">{icon}</div>}
      <p className="text-sm text-muted-foreground max-w-sm">{title || (k ? t(k) : '')}</p>
      {action}
    </div>
  )
}

export function StatCard({ label, value, sub, icon }: { label: string; value: string | number; sub?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {icon && <span className="text-muted-foreground/70">{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  )
}
