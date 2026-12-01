'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { StatusBadge } from '@/components/shared/status-badge'
import { ProductName } from '@/components/shared/l10n'
import { EmptyState } from '@/components/shared/widgets'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Package, PackageSearch } from 'lucide-react'
import { toast } from 'sonner'
import { jod, dateTimeStr } from '@/lib/format'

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
  createdAt: string
  customerName: string
  customerPhone: string
  customerAddress: string
  trackingNumber: string | null
  items: OrderItem[]
  business: { id: string; slug: string; nameEn: string; nameAr: string; whatsapp: string; cliqAlias: string | null }
}

export default function MyOrdersPage() {
  const { t } = useI18n()
  const { data, loading, error, refresh } = useApi<{ items: Order[] }>(
    () => api('/api/retail-orders?scope=customer'),
    []
  )
  const [detail, setDetail] = useState<Order | null>(null)

  const cancelOrder = async (order: Order) => {
    try {
      await api(`/api/retail-orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) })
      toast.success(t('pu.cancelled'))
      setDetail(null)
      refresh()
    } catch {
      toast.error(t('common.error'))
    }
  }

  if (loading && !data) {
    return <div className="mx-auto max-w-4xl px-4 py-10 space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}</div>
  }

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <EmptyState
          icon={<PackageSearch className="h-10 w-10" />}
          title={t('wg.loginCta')}
          action={<Button asChild><Link href="/auth/login">{t('auth.loginCta')}</Link></Button>}
        />
      </div>
    )
  }

  const orders = data?.items || []

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-extrabold">{t('acc.orders')}</h1>
      {orders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-10 w-10" />}
          title={t('acc.noOrders')}
          action={<Button asChild><Link href="/products">{t('acc.browseMarketplace')}</Link></Button>}
        />
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <button key={o.id} onClick={() => setDetail(o)} className="w-full rounded-xl border bg-card p-4 text-start transition-all hover:shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold" dir="ltr">{o.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">{t('acc.placedOn')}: {dateTimeStr(o.createdAt)} · {o.business.nameEn}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={o.status} />
                  <StatusBadge status={o.paymentStatus} kind="pay" />
                  <span className="text-sm font-bold tabular-nums" dir="ltr">{jod(o.totalAmount)}</span>
                </div>
              </div>
              <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">
                {o.items.map((i) => `${i.productNameSnapshot.split(' / ')[0]} ×${i.quantity}`).join(' · ')}
              </p>
            </button>
          ))}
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
                  <p>{detail.customerAddress}</p>
                  {detail.trackingNumber && <p className="mt-1 font-mono" dir="ltr">{t('do.tracking')}: {detail.trackingNumber}</p>}
                </div>
                <ul className="divide-y rounded-lg border">
                  {detail.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0 flex-1 truncate"><ProductName nameEn={i.productNameSnapshot.split(' / ')[0]} nameAr={i.productNameSnapshot.split(' / ')[1]} /></span>
                      <span className="text-muted-foreground tabular-nums" dir="ltr">×{i.quantity}</span>
                      <span className="font-semibold tabular-nums" dir="ltr">{jod(i.totalPrice)}</span>
                    </li>
                  ))}
                </ul>
                <div className="space-y-1">
                  <div className="flex justify-between text-muted-foreground"><span>{t('common.subtotal')}</span><span className="tabular-nums" dir="ltr">{jod(detail.subtotal)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>{t('common.shipping')}</span><span className="tabular-nums" dir="ltr">{jod(detail.shippingCost)}</span></div>
                  <div className="flex justify-between font-bold"><span>{t('common.total')}</span><span className="tabular-nums" dir="ltr">{jod(detail.totalAmount)}</span></div>
                </div>
                {detail.paymentMethod === 'cliq' && detail.paymentStatus !== 'paid' && detail.business.cliqAlias && (
                  <p className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-800">{t('shop.cliqNote', { alias: detail.business.cliqAlias })}</p>
                )}
              </div>
              <DialogFooter className="flex-wrap gap-2">
                <a href={`https://wa.me/${detail.business.whatsapp.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer">
                  <Button variant="outline" size="sm">{t('do.contactCustomer')}</Button>
                </a>
                {detail.status === 'pending' && (
                  <Button variant="destructive" size="sm" onClick={() => cancelOrder(detail)}>{t('pu.cancelOrder')}</Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
