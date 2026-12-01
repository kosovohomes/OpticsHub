'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { useApi } from '@/hooks/use-api'
import { StatusBadge } from '@/components/shared/status-badge'
import { BizName } from '@/components/shared/l10n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { WHOLESALE_TRANSITIONS } from '@/lib/orders'
import { jod, dateTimeStr } from '@/lib/format'
import { toast } from 'sonner'

export type WsOrder = {
  id: string
  orderNumber: string
  status: string
  paymentStatus: string
  paymentArrangement: string | null
  notes: string | null
  rejectionReason: string | null
  subtotal: number
  shippingCost: number
  totalAmount: number
  createdAt: string
  items: { id: string; productNameSnapshot: string; quantity: number; unitPrice: number; appliedTierMinQty: number | null; lineTotal: number }[]
  statusHistory: { id: string; fromStatus: string | null; toStatus: string; notes: string | null; createdAt: string; changedBy?: { fullName: string } | null }[]
  paymentRecords: { id: string; amount: number; paymentMethod: string | null; paymentReference: string | null; status: string; notes: string | null; recordedAt: string; recordedByBusiness?: { tradeNameEn: string; tradeNameAr: string } | null; recordedByUser?: { fullName: string } | null }[]
  buyerBusiness?: { id: string; tradeNameEn?: string | null; tradeNameAr?: string | null; legalNameEn?: string | null; legalNameAr?: string | null }
  supplierBusiness?: { id: string; tradeNameEn?: string | null; tradeNameAr?: string | null; legalNameEn?: string | null; legalNameAr?: string | null }
}

type Props = {
  order: WsOrder
  side: 'buyer' | 'supplier'
  onClose: () => void
  onChanged: () => void
}

export function WsOrderDetail({ order, side, onClose, onChanged }: Props) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)

  // The list endpoint returns a summary — fetch the authoritative detail
  // (timeline + payment records) when the dialog opens.
  const detail = useApi<WsOrder>(() => api(`/api/wholesale-orders/${order.id}`), [order.id])
  const full = detail.data || order
  const history = full.statusHistory ?? []
  const payments = full.paymentRecords ?? []
  const [rejectReason, setRejectReason] = useState('')
  const [payForm, setPayForm] = useState<{ open: boolean; amount: string; method: string; reference: string; recordType: string; notes: string }>({ open: false, amount: '', method: 'cliq', reference: '', recordType: 'partial', notes: '' })

  const transitions = WHOLESALE_TRANSITIONS[full.status] || []

  const changeStatus = async (toStatus: string, notes?: string) => {
    setBusy(true)
    try {
      await api(`/api/wholesale-orders/${order.id}/status`, { method: 'POST', body: JSON.stringify({ toStatus, notes }) })
      toast.success(t('wo.statusUpdated'))
      onClose()
      onChanged()
    } catch (e) {
      const code = (e as Error).message
      toast.error(code === 'REJECTION_REASON_REQUIRED' ? t('wo.rejectReason') : t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const recordPayment = async () => {
    setBusy(true)
    try {
      await api(`/api/wholesale-orders/${order.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: parseFloat(payForm.amount) || 0,
          paymentMethod: payForm.method,
          paymentReference: payForm.reference || undefined,
          recordType: payForm.recordType,
          notes: payForm.notes || undefined,
        }),
      })
      toast.success(t('wo.payRecorded'))
      setPayForm({ ...payForm, open: false })
      onChanged()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const paidSum = payments.filter((p) => p.status !== 'disputed').reduce((s, p) => s + p.amount, 0)

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto scroll-thin sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 font-mono" dir="ltr">
            {order.orderNumber}
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} kind="pay" />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">{t('wo.buyer')}</p>
              <p className="font-semibold">{order.buyerBusiness ? <BizName nameEn={order.buyerBusiness.tradeNameEn || order.buyerBusiness.legalNameEn} nameAr={order.buyerBusiness.tradeNameAr || order.buyerBusiness.legalNameAr} /> : '—'}</p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">{t('common.supplier')}</p>
              <p className="font-semibold">{order.supplierBusiness ? <BizName nameEn={order.supplierBusiness.tradeNameEn || order.supplierBusiness.legalNameEn} nameAr={order.supplierBusiness.tradeNameAr || order.supplierBusiness.legalNameAr} /> : '—'}</p>
            </div>
          </div>

          {order.paymentArrangement && (
            <p className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-800">
              <span className="font-semibold">{t('wo.arrangement')}:</span> {order.paymentArrangement}
            </p>
          )}
          {order.notes && <p className="rounded-lg bg-muted/60 p-3 text-xs italic text-muted-foreground">"{order.notes}"</p>}
          {order.rejectionReason && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <span className="font-semibold">{t('wo.rejectReason')}:</span> {order.rejectionReason}
            </p>
          )}

          {/* items */}
          <ul className="divide-y rounded-lg border">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{i.productNameSnapshot.split(' / ')[0]}</p>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    ×{i.quantity} @ {i.unitPrice.toFixed(3)}{i.appliedTierMinQty ? ` · tier ≥${i.appliedTierMinQty}` : ''}
                  </p>
                </div>
                <span className="font-semibold tabular-nums" dir="ltr">{jod(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1">
            <div className="flex justify-between text-muted-foreground"><span>{t('common.subtotal')}</span><span className="tabular-nums" dir="ltr">{jod(order.subtotal)}</span></div>
            <div className="flex justify-between font-bold"><span>{t('common.total')}</span><span className="tabular-nums" dir="ltr">{jod(order.totalAmount)}</span></div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{t('wo.paySummary')}</span>
              <span className="tabular-nums" dir="ltr">{jod(paidSum)} / {jod(order.totalAmount)}</span>
            </div>
          </div>

          {/* actions */}
          {transitions.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t pt-3">
              {transitions.map((next) => (
                <Button
                  key={next}
                  size="sm"
                  variant={next === 'rejected' || next === 'cancelled' ? 'destructive' : 'default'}
                  disabled={busy}
                  onClick={() => {
                    if (next === 'rejected') {
                      const reason = window.prompt(t('wo.rejectReason'))
                      if (reason) changeStatus('rejected', reason)
                    } else if (next === 'cancelled') {
                      const note = window.prompt(t('common.reason'))
                      changeStatus('cancelled', note || undefined)
                    } else {
                      changeStatus(next)
                    }
                  }}
                >
                  {t(
                    (next === 'confirmed' ? 'wo.confirmOrder'
                    : next === 'rejected' ? 'wo.rejectOrder'
                    : next === 'preparing' ? 'wo.markPreparing'
                    : next === 'dispatched' ? 'wo.markDispatched'
                    : next === 'delivered' ? 'wo.markDelivered'
                    : next === 'completed' ? 'pu.confirmReceipt'
                    : 'pu.cancelOrder') as 'wo.confirmOrder'
                  )}
                </Button>
              ))}
            </div>
          )}

          {/* payments */}
          <div className="rounded-lg border">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <p className="font-semibold">{t('wo.payments')}</p>
              <Button size="sm" variant="outline" onClick={() => setPayForm({ ...payForm, open: true })} disabled={order.status === 'cancelled' || order.status === 'rejected'}>
                {t('wo.recordPayment')}
              </Button>
            </div>
            {payments.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted-foreground">{t('pay.unpaid')}</p>
            ) : (
              <ul className="divide-y">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold tabular-nums" dir="ltr">{jod(p.amount)}</p>
                      <p className="text-muted-foreground">
                        {p.paymentReference ? `${p.paymentReference} · ` : ''}{dateTimeStr(p.recordedAt)}
                        {p.recordedByUser ? ` · ${p.recordedByUser.fullName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p.paymentMethod && <Badge variant="outline" className="text-[10px]">{t(`pay.${p.paymentMethod}` as 'pay.cliq')}</Badge>}
                      <Badge variant="outline" className={p.status === 'full' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : p.status === 'disputed' ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                        {p.status === 'full' ? t('pay.paid') : p.status === 'disputed' ? t('pay.disputed') : t('pay.partially_paid')}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* history timeline */}
          <div className="rounded-lg border">
            <p className="border-b px-3 py-2 font-semibold">{t('common.timeline')}</p>
            <ol className="space-y-0 p-3">
              {history.map((h, i) => (
                <li key={h.id} className="relative flex gap-3 pb-3 last:pb-0">
                  <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                    <span className={`h-2.5 w-2.5 rounded-full ${i === history.length - 1 ? 'bg-primary' : 'bg-primary/40'}`} />
                    {i < history.length - 1 && <span className="absolute top-4 h-[calc(100%-8px)] w-px bg-border" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <StatusBadge status={h.toStatus} />
                      {h.changedBy && <span className="ms-2 text-xs text-muted-foreground">{h.changedBy.fullName}</span>}
                    </p>
                    {h.notes && <p className="mt-0.5 text-xs italic text-muted-foreground">{h.notes}</p>}
                    <p className="text-[11px] text-muted-foreground">{dateTimeStr(h.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* payment dialog */}
        <Dialog open={payForm.open} onOpenChange={(v) => setPayForm({ ...payForm, open: v })}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-sm">{side === 'buyer' ? t('pu.recordPaymentBuyer') : t('wo.recordPayment')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">{t('wo.payAmount')}</Label>
                  <Input type="number" step="0.001" min="0" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                </div>
                <div>
                  <Label className="text-xs">{t('wo.payMethod')}</Label>
                  <Select value={payForm.method} onValueChange={(v) => setPayForm({ ...payForm, method: v })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cliq">{t('pay.cliq')}</SelectItem>
                      <SelectItem value="bank_transfer">{t('pay.bank_transfer')}</SelectItem>
                      <SelectItem value="cash">{t('pay.cash')}</SelectItem>
                      <SelectItem value="cheque">{t('pay.cheque')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-xs">{t('wo.payReference')}</Label>
                <Input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} className="mt-1" dir="ltr" />
              </div>
              <div>
                <Label className="text-xs">{t('wo.paySummary')}</Label>
                <Select value={payForm.recordType} onValueChange={(v) => setPayForm({ ...payForm, recordType: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="partial">{t('pay.partially_paid')}</SelectItem>
                    <SelectItem value="full">{t('pay.paid')}</SelectItem>
                    <SelectItem value="disputed">{t('pay.disputed')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">{t('common.notes')}</Label>
                <Textarea value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} rows={2} className="mt-1" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPayForm({ ...payForm, open: false })}>{t('common.cancel')}</Button>
              <Button onClick={recordPayment} disabled={busy || (payForm.recordType !== 'disputed' && !(parseFloat(payForm.amount) > 0))}>
                {t('wo.recordPayment')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  )
}
