'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { StatusBadge } from '@/components/shared/status-badge'
import { EmptyState, SectionTitle } from '@/components/shared/widgets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'
import { jod, dateTimeStr } from '@/lib/format'
import { RETAIL_TRANSITIONS } from '@/lib/orders'

type OrderItem = { id: string; productNameSnapshot: string; quantity: number; unitPrice: number; totalPrice: number }
type Order = {
  id: string
  orderNumber: string
  status: string
  paymentMethod: string
  paymentStatus: string
  subtotal: number
  shippingCost: number
  totalAmount: number
  commissionRate: number
  commissionAmount: number
  customerName: string
  customerPhone: string
  customerAddress: string
  customerCity: string | null
  trackingNumber: string | null
  notes: string | null
  createdAt: string
  items: OrderItem[]
}

export default function DashboardOrdersPage() {
  const { t } = useI18n()
  const [statusFilter, setStatusFilter] = useState('all')
  const orders = useApi<{ items: Order[] }>(
    () => api(`/api/retail-orders?scope=shop${statusFilter !== 'all' ? `&status=${statusFilter}` : ''}`),
    [statusFilter]
  )
  const [detail, setDetail] = useState<Order | null>(null)
  const [tracking, setTracking] = useState('')
  const [busy, setBusy] = useState(false)

  const openDetail = (o: Order) => {
    setDetail(o)
    setTracking(o.trackingNumber || '')
  }

  const patch = async (id: string, body: Record<string, unknown>, message: string) => {
    setBusy(true)
    try {
      await api(`/api/retail-orders/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
      toast.success(message)
      setDetail(null)
      orders.refresh()
    } catch (e) {
      toast.error((e as Error).message === 'ILLEGAL_TRANSITION' ? t('common.error') : t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const items = orders.data?.items || []

  return (
    <div className="space-y-6">
      <SectionTitle
        action={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common.all')}</SelectItem>
              {Object.keys(RETAIL_TRANSITIONS).map((s) => (
                <SelectItem key={s} value={s}>{t(`status.${s}` as 'status.pending')}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        {t('dash.orders')}
      </SectionTitle>

      {orders.loading && !orders.data ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={<ShoppingCart className="h-10 w-10" />} title={t('do.newOrdersFirst')} />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('acc.orderNumber')}</TableHead>
                <TableHead>{t('do.customer')}</TableHead>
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
                  <TableCell>
                    <p className="text-sm font-medium">{o.customerName}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">{o.customerPhone}</p>
                  </TableCell>
                  <TableCell className="tabular-nums">{o.items.length}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">{jod(o.totalAmount)}</TableCell>
                  <TableCell><StatusBadge status={o.status} /></TableCell>
                  <TableCell><StatusBadge status={o.paymentStatus} kind="pay" /></TableCell>
                  <TableCell className="text-end">
                    <Button variant="outline" size="sm" onClick={() => openDetail(o)}>{t('common.details')}</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto scroll-thin sm:max-w-lg">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono" dir="ltr">{detail.orderNumber}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={detail.status} />
                  <StatusBadge status={detail.paymentStatus} kind="pay" />
                  <Badge variant="outline">{t(`pay.${detail.paymentMethod}` as 'pay.cod')}</Badge>
                </div>

                <div className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                  <p className="font-semibold text-foreground">{detail.customerName}</p>
                  <p dir="ltr">{detail.customerPhone}</p>
                  <p>{detail.customerCity} — {detail.customerAddress}</p>
                  {detail.notes && <p className="mt-1 italic">"{detail.notes}"</p>}
                </div>

                <ul className="divide-y rounded-lg border">
                  {detail.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="min-w-0 flex-1 truncate">{i.productNameSnapshot.split(' / ')[0]}</span>
                      <span className="text-muted-foreground tabular-nums" dir="ltr">×{i.quantity}</span>
                      <span className="font-semibold tabular-nums" dir="ltr">{jod(i.totalPrice)}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1">
                  <div className="flex justify-between text-muted-foreground"><span>{t('common.subtotal')}</span><span className="tabular-nums" dir="ltr">{jod(detail.subtotal)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>{t('common.shipping')}</span><span className="tabular-nums" dir="ltr">{jod(detail.shippingCost)}</span></div>
                  <div className="flex justify-between rounded-md bg-accent/60 px-2 py-1 text-xs">
                    <span>{t('do.commissionLine', { rate: detail.commissionRate, amount: detail.commissionAmount.toFixed(3) })}</span>
                  </div>
                  <div className="flex justify-between font-bold"><span>{t('common.total')}</span><span className="tabular-nums" dir="ltr">{jod(detail.totalAmount)}</span></div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{t('do.tracking')}</p>
                  <Input value={tracking} onChange={(e) => setTracking(e.target.value)} dir="ltr" />
                </div>

                <div className="flex flex-wrap gap-2 border-t pt-3">
                  {(RETAIL_TRANSITIONS[detail.status] || []).map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant={next === 'cancelled' ? 'destructive' : 'default'}
                      disabled={busy}
                      onClick={() => patch(detail.id, { status: next }, t('do.updateStatus'))}
                    >
                      {t(`status.${next}` as 'status.pending')}
                    </Button>
                  ))}
                  {detail.paymentStatus !== 'paid' && detail.status !== 'cancelled' && (
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => patch(detail.id, { paymentStatus: 'paid' }, t('do.markPaid'))}>
                      {t('do.markPaid')}
                    </Button>
                  )}
                  {detail.paymentStatus === 'paid' && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => patch(detail.id, { paymentStatus: 'pending' }, t('do.markUnpaid'))}>
                      {t('do.markUnpaid')}
                    </Button>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => patch(detail.id, { trackingNumber: tracking }, t('common.saved'))} disabled={busy}>
                  {t('common.save')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
