import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { getBusinessContext } from '@/lib/session'
import { StatusBadge } from '@/components/shared/status-badge'
import { StatCard, SectionTitle } from '@/components/shared/widgets'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Percent } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function DashboardCommissionsPage() {
  const { t } = await getI18n()
  const ctx = await getBusinessContext()
  if (!ctx) return null

  const entries = await db.retailCommissionLedger.findMany({
    where: { businessId: ctx.business.id },
    include: { retailOrder: { select: { orderNumber: true, createdAt: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const thisMonth = entries.filter((e) => e.createdAt >= monthStart)
  const sum = (arr: typeof entries) => arr.reduce((s, e) => s + e.commissionAmount, 0)
  const pending = entries.filter((e) => e.status === 'pending')

  return (
    <div className="space-y-6">
      <SectionTitle>{t('cm.statements')}</SectionTitle>
      <p className="text-xs text-muted-foreground">{t('cm.note')}</p>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t('cm.thisMonth')} value={sum(thisMonth).toFixed(3) + ' JOD'} icon={<Percent className="h-4 w-4" />} />
        <StatCard label={t('cm.totalPending')} value={sum(pending).toFixed(3) + ' JOD'} />
        <StatCard label={t('ov.commissionRate')} value={`${ctx.business.commissionRate}%`} />
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('acc.orderNumber')}</TableHead>
              <TableHead>{t('common.date')}</TableHead>
              <TableHead>{t('cm.orderTotal')}</TableHead>
              <TableHead>{t('cm.rate')}</TableHead>
              <TableHead>{t('cm.amount')}</TableHead>
              <TableHead>{t('common.status')}</TableHead>
              <TableHead>{t('cm.period')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.length === 0 && (
              <TableRow><TableCell colSpan={7} className="text-center text-sm text-muted-foreground">{t('acc.noOrders')}</TableCell></TableRow>
            )}
            {entries.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-mono text-xs font-bold" dir="ltr">{e.retailOrder?.orderNumber || '—'}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{e.createdAt.toISOString().slice(0, 10)}</TableCell>
                <TableCell className="tabular-nums" dir="ltr">{e.orderTotal.toFixed(3)} JOD</TableCell>
                <TableCell className="tabular-nums" dir="ltr">{e.commissionRate}%</TableCell>
                <TableCell className="font-semibold tabular-nums" dir="ltr">{e.commissionAmount.toFixed(3)} JOD</TableCell>
                <TableCell><StatusBadge status={e.status} kind="ledger" /></TableCell>
                <TableCell className="text-xs text-muted-foreground">{e.periodMonth ? e.periodMonth.toISOString().slice(0, 7) : '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
