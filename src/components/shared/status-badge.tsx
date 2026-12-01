'use client'

import { useI18n } from '@/lib/i18n/provider'
import { Badge } from '@/components/ui/badge'
import type { DictKey } from '@/lib/i18n/dictionaries'

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  pending_supplier_confirmation: 'bg-amber-100 text-amber-800 border-amber-200',
  confirmed: 'bg-teal-100 text-teal-800 border-teal-200',
  preparing: 'bg-sky-100 text-sky-800 border-sky-200',
  shipped: 'bg-sky-100 text-sky-800 border-sky-200',
  dispatched: 'bg-sky-100 text-sky-800 border-sky-200',
  delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
  rejected: 'bg-red-100 text-red-700 border-red-200',
  paid: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  partially_paid: 'bg-amber-100 text-amber-800 border-amber-200',
  unpaid: 'bg-stone-100 text-stone-600 border-stone-200',
  disputed: 'bg-red-100 text-red-700 border-red-200',
  settled: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
}

export function StatusBadge({ status, kind = 'status' }: { status: string; kind?: 'status' | 'pay' | 'doc' | 'ledger' }) {
  const { t } = useI18n()
  const prefix = kind === 'pay' ? 'pay' : kind === 'doc' ? 'doc' : kind === 'ledger' ? 'ledger' : 'status'
  const key = `${prefix}.${status}` as DictKey
  return (
    <Badge variant="outline" className={`border font-medium whitespace-nowrap ${STATUS_COLORS[status] || 'bg-muted text-muted-foreground'}`}>
      {t(key)}
    </Badge>
  )
}
