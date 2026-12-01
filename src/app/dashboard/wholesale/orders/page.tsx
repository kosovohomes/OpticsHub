'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { StatusBadge } from '@/components/shared/status-badge'
import { EmptyState, SectionTitle } from '@/components/shared/widgets'
import { BizName } from '@/components/shared/l10n'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Inbox } from 'lucide-react'
import { jod, dateTimeStr } from '@/lib/format'
import { WsOrderDetail, type WsOrder } from '@/components/dashboard/ws-order-detail'
import { WHOLESALE_TRANSITIONS } from '@/lib/orders'

export default function SupplierOrdersPage() {
  const { t } = useI18n()
  const [statusFilter, setStatusFilter] = useState('open')
  const orders = useApi<{ items: WsOrder[] }>(
    () => api(`/api/wholesale-orders?scope=supplier${statusFilter !== 'all' ? `&status=${statusFilter}` : ''}`),
    [statusFilter]
  )
  const [detail, setDetail] = useState<WsOrder | null>(null)

  const statuses = ['all', 'open', ...Object.keys(WHOLESALE_TRANSITIONS)]
  const items = orders.data?.items || []

  return (
    <div className="space-y-6">
      <SectionTitle
        action={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="open">{t('ov.openOrders')}</SelectItem>
              {statuses.map((s) => (
                <SelectItem key={s} value={s}>
                  {s === 'all' ? t('common.all') : s === 'open' ? t('ov.openOrders') : t(`status.${s}` as 'status.pending')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        {t('wo.incomingTitle')}
      </SectionTitle>

      {orders.loading && !orders.data ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={<Inbox className="h-10 w-10" />} title={t('pu.noOrders')} />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('acc.orderNumber')}</TableHead>
                <TableHead>{t('wo.buyer')}</TableHead>
                <TableHead>{t('do.items')}</TableHead>
                <TableHead>{t('common.total')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead>{t('acc.paymentStatus')}</TableHead>
                <TableHead className="text-end">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <p className="font-mono text-xs font-bold" dir="ltr">{o.orderNumber}</p>
                    <p className="text-[11px] text-muted-foreground">{dateTimeStr(o.createdAt)}</p>
                  </TableCell>
                  <TableCell className="text-sm font-medium"><BizName nameEn={o.buyerBusiness?.tradeNameEn || o.buyerBusiness?.legalNameEn} nameAr={o.buyerBusiness?.tradeNameAr || o.buyerBusiness?.legalNameAr} /></TableCell>
                  <TableCell className="tabular-nums">{o.items.length}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">{jod(o.totalAmount)}</TableCell>
                  <TableCell><StatusBadge status={o.status} /></TableCell>
                  <TableCell><StatusBadge status={o.paymentStatus} kind="pay" /></TableCell>
                  <TableCell className="text-end">
                    <Button variant="outline" size="sm" onClick={() => setDetail(o)}>{t('common.details')}</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {detail && (
        <WsOrderDetail
          order={detail}
          side="supplier"
          onClose={() => setDetail(null)}
          onChanged={() => orders.refresh()}
        />
      )}
    </div>
  )
}
