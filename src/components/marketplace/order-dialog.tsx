'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { jod } from '@/lib/format'
import type { DictKey } from '@/lib/i18n/dictionaries'
import type { WholesaleOfferItem } from '@/components/marketplace/wholesale-browser'

export function OrderDialog({ offer, onClose }: { offer: WholesaleOfferItem | null; onClose: () => void }) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [qty, setQty] = useState<number>(offer?.moq || 0)
  const [arrangement, setArrangement] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  // tier preview (mirrors server-side resolution)
  const preview = useMemo(() => {
    if (!offer) return null
    const eligible = offer.tiers.filter((tr) => qty >= tr.minQuantity)
    const unitPrice = eligible.length ? eligible[eligible.length - 1].unitPrice : offer.basePrice
    const moqOk = qty >= offer.moq
    const incOk = offer.increment <= 1 || (qty - offer.moq) % offer.increment === 0
    const stockOk = offer.stock === null || qty <= offer.stock
    return { unitPrice, lineTotal: Math.round(unitPrice * qty * 1000) / 1000, moqOk, incOk, stockOk }
  }, [offer, qty])

  const submit = async () => {
    if (!offer || !preview || !preview.moqOk || !preview.incOk || !preview.stockOk) return
    setBusy(true)
    try {
      await api<{ orderNumber: string }>('/api/wholesale-orders', {
        method: 'POST',
        body: JSON.stringify({
          supplierBusinessId: offer.supplier.id,
          items: [{ offerId: offer.id, qty }],
          paymentArrangement: arrangement || undefined,
          notes: notes || undefined,
        }),
      })
      toast.success(t('wo.orderPlaced'))
      onClose()
      router.push('/dashboard/purchasing')
    } catch (e) {
      const code = (e as Error).message
      const key: DictKey = code === 'MOQ_NOT_MET' ? 'wo.moqError' : code === 'INCREMENT_INVALID' ? 'wo.incrementError' : 'err.generic'
      const vars = code === 'MOQ_NOT_MET' ? { count: offer.moq } : code === 'INCREMENT_INVALID' ? { count: offer.increment } : undefined
      toast.error(t(key, vars))
    } finally {
      setBusy(false)
    }
  }

  if (!offer || !preview) return null

  return (
    <Dialog open={!!offer} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('wo.orderTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg border bg-muted/50 p-3">
            {offer.product.image && (
               
              <img src={offer.product.image} alt="" className="h-12 w-12 rounded-md object-cover" />
            )}
            <div className="min-w-0">
              <p className="line-clamp-1 text-sm font-semibold">{locale === 'ar' ? offer.product.nameAr : offer.product.nameEn}</p>
              <p className="text-xs text-muted-foreground">{offer.product.brand}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{t('wo.quantity')}</Label>
              <Input
                type="number" min={offer.moq} step={offer.increment} value={qty}
                onChange={(e) => setQty(parseInt(e.target.value, 10) || 0)}
                className="mt-1 tabular-nums" dir="ltr"
              />
            </div>
            <div>
              <Label className="text-xs">{t('ws.basePrice')}</Label>
              <div className="mt-1 rounded-md border bg-muted px-3 py-2 text-sm font-semibold tabular-nums" dir="ltr">{jod(offer.basePrice)}</div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">{t('ws.moqValue', { count: offer.moq })}{offer.increment > 1 && ` · ${t('ws.increment', { count: offer.increment })}`}</p>

          <div className="rounded-lg border bg-background p-3">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('wo.tierPreview')}</p>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{t('wo.unitPriceApplied')}</span>
              <span className="font-semibold tabular-nums" dir="ltr">{jod(preview.unitPrice)}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm">
              <span className="text-muted-foreground">{t('wo.lineTotal')}</span>
              <span className="font-bold tabular-nums" dir="ltr">{jod(preview.lineTotal)}</span>
            </div>
            {!preview.moqOk && <p className="mt-2 text-xs text-red-600">{t('wo.moqError', { count: offer.moq })}</p>}
            {preview.moqOk && !preview.incOk && <p className="mt-2 text-xs text-red-600">{t('wo.incrementError', { count: offer.increment })}</p>}
            {!preview.stockOk && <p className="mt-2 text-xs text-red-600">{t('product.outOfStock')}</p>}
          </div>

          <div>
            <Label className="text-xs">{t('wo.paymentArrangement')}</Label>
            <Input value={arrangement} onChange={(e) => setArrangement(e.target.value)} className="mt-1" placeholder={t('wo.paymentArrangement')} />
          </div>
          <div>
            <Label className="text-xs">{t('wo.notesToSupplier')}</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button onClick={submit} disabled={busy || !preview.moqOk || !preview.incOk || !preview.stockOk || qty <= 0}>
            {t('wo.placeOrder')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
