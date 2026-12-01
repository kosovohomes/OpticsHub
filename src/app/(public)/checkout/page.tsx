'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { useCartStore, groupByBusiness } from '@/lib/cart-store'
import { api } from '@/lib/client'
import { useApi } from '@/hooks/use-api'
import { ProductName } from '@/components/shared/l10n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState } from '@/components/shared/widgets'
import { ShoppingBag, CheckCircle2, Info, PartyPopper } from 'lucide-react'
import { toast } from 'sonner'
import { jod } from '@/lib/format'

type Zone = { id: string; name: string; price: number; estimatedDaysMin: number | null; estimatedDaysMax: number | null; cities: string[] }

type CheckoutResult = {
  orders: { orderNumber: string; businessName: string; total: number }[]
  grandTotal: number
}

const JORDAN_CITIES = ['Amman', 'Zarqa', 'Irbid', 'Aqaba', 'Mafraq', 'Jerash', 'Ajloun', 'Madaba', 'Balqa', 'Karak', 'Tafilah', "Ma'an", 'Salt']

export default function CheckoutPage() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const { items, clear, clearBusiness } = useCartStore()
  const groups = useMemo(() => Object.entries(groupByBusiness(items)), [items])

  const [form, setForm] = useState({ name: '', phone: '', email: '', city: 'Amman', address: '', paymentMethod: 'cod', notes: '' })
  const [zones, setZones] = useState<Record<string, string | null>>({})
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<CheckoutResult | null>(null)

  // fetch shipping zones for every shop in the cart
  const businessIds = groups.map(([id]) => id).join(',')
  const { data: zonesData } = useApi<{ items: Record<string, Zone[]> }>(
    async () => {
      const all: Record<string, Zone[]> = {}
      for (const [bizId] of groups) {
        try {
          const res = await api<{ items: Zone[] }>(`/api/shipping-zones?businessId=${bizId}`)
          all[bizId] = res.items as Zone[]
        } catch {
          all[bizId] = []
        }
      }
      return { items: all }
    },
    [businessIds],
    businessIds.length > 0
  )

  useEffect(() => {
    if (!zonesData) return
    setZones((prev) => {
      const next = { ...prev }
      for (const [bizId, list] of Object.entries(zonesData.items)) {
        if (next[bizId] === undefined) next[bizId] = list.length > 0 ? list[0].id : null
      }
      return next
    })
  }, [zonesData])

  const shippingFor = (bizId: string): number => {
    const list = zonesData?.items[bizId] || []
    const z = zones[bizId]
    const zone = list.find((x) => x.id === z)
    return zone?.price ?? 0
  }

  const grandTotal = items.reduce((s, i) => s + i.price * i.qty, 0) + groups.reduce((s, [bizId]) => s + shippingFor(bizId), 0)

  const placeOrder = async () => {
    if (!form.name || !form.phone || !form.address) {
      toast.error(t('co.requiredFields'))
      return
    }
    setBusy(true)
    try {
      const res = await api<CheckoutResult>('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.name,
          customerPhone: form.phone,
          customerEmail: form.email || undefined,
          customerCity: form.city,
          customerAddress: form.address,
          paymentMethod: form.paymentMethod,
          notes: form.notes || undefined,
          groups: groups.map(([bizId, groupItems]) => ({
            businessId: bizId,
            zoneId: zones[bizId] || null,
            items: groupItems.map((i) => ({ listingId: i.listingId, qty: i.qty })),
          })),
        }),
      })
      setResult(res)
      for (const [bizId] of groups) clearBusiness(bizId)
    } catch (e) {
      const code = (e as Error).message
      if (code === 'INSUFFICIENT_STOCK' || code === 'ITEM_UNAVAILABLE') {
        toast.error(t('co.someEmpty'))
      } else {
        toast.error(t('err.generic'))
      }
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <PartyPopper className="h-8 w-8 text-emerald-600" />
        </div>
        <h1 className="text-2xl font-extrabold">{t('co.successTitle')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('co.successMsg')}</p>
        <div className="mt-6 rounded-xl border bg-card p-4 text-start">
          <p className="mb-3 text-sm font-semibold">{t('co.yourOrders')}</p>
          <ul className="space-y-2">
            {result.orders.map((o) => (
              <li key={o.orderNumber} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-sm">
                <span className="font-mono" dir="ltr">{o.orderNumber}</span>
                <span className="text-muted-foreground">{o.businessName}</span>
                <span className="font-bold tabular-nums" dir="ltr">{jod(o.total)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t pt-3 text-sm font-bold" dir="ltr">{t('co.grandTotal')}: {jod(result.grandTotal)}</p>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild><Link href="/account/orders">{t('co.viewOrders')}</Link></Button>
          <Button variant="outline" asChild><Link href="/products">{t('cart.continueShopping')}</Link></Button>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<ShoppingBag className="h-12 w-12" />}
          title={t('cart.empty')}
          action={<Button asChild><Link href="/products">{t('cart.emptyCta')}</Link></Button>}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-extrabold">{t('co.title')}</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* customer */}
          <div className="rounded-xl border bg-card p-4 space-y-4">
            <h2 className="text-sm font-bold">{t('co.contactInfo')}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs">{t('co.fullName')} *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs">{t('common.phone')} *</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1" dir="ltr" placeholder="+962 7..." />
              </div>
              <div>
                <Label className="text-xs">{t('common.email')}</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1" dir="ltr" />
              </div>
              <div>
                <Label className="text-xs">{t('co.city')}</Label>
                <Select value={form.city} onValueChange={(v) => setForm({ ...form, city: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {JORDAN_CITIES.map((c) => <SelectItem key={c} value={c}>{locale === 'ar' ? AR_CITIES[c] || c : c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">{t('co.address')} *</Label>
              <Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={2} className="mt-1" />
            </div>
          </div>

          {/* per-shop groups */}
          <p className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <Info className="h-4 w-4 shrink-0" />
            {t('cart.splitNote')}
          </p>
          {groups.map(([bizId, groupItems]) => {
            const list = zonesData?.items[bizId] || []
            const subtotal = groupItems.reduce((s, i) => s + i.price * i.qty, 0)
            const ship = shippingFor(bizId)
            return (
              <div key={bizId} className="rounded-xl border bg-card">
                <div className="border-b bg-muted/40 px-4 py-2.5">
                  <p className="text-sm font-bold">{groupItems[0].businessName}</p>
                  <p className="text-xs text-muted-foreground">{t('cart.itemsFrom', { count: groupItems.length, shop: groupItems[0].businessName })}</p>
                </div>
                <ul className="divide-y px-4">
                  {groupItems.map((i) => (
                    <li key={i.listingId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <ProductName nameEn={i.nameEn} nameAr={i.nameAr} className="min-w-0 flex-1 truncate" />
                      <span className="text-muted-foreground tabular-nums" dir="ltr">×{i.qty}</span>
                      <span className="font-semibold tabular-nums" dir="ltr">{jod(i.price * i.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="border-t px-4 py-3">
                  <Label className="text-xs">{t('co.chooseZone')}</Label>
                  <Select
                    value={zones[bizId] || 'pickup'}
                    onValueChange={(v) => setZones((prev) => ({ ...prev, [bizId]: v === 'pickup' ? null : v }))}
                  >
                    <SelectTrigger className="mt-1 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pickup">{t('co.pickup')}</SelectItem>
                      {list.map((z) => (
                        <SelectItem key={z.id} value={z.id}>
                          {z.name} — {z.price.toFixed(3)} JOD
                          {z.estimatedDaysMin ? ` (${z.estimatedDaysMin}-${z.estimatedDaysMax || '?'}d)` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-between border-t bg-muted/30 px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">{t('cart.perShopTotal', { shop: groupItems[0].businessName })}</span>
                  <span className="font-bold tabular-nums" dir="ltr">{jod(subtotal + ship)}</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* summary */}
        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-4 space-y-4 lg:sticky lg:top-20">
            <h2 className="text-sm font-bold">{t('co.paymentMethod')}</h2>
            <div className="space-y-2">
              {[
                { v: 'cod', label: t('co.cod') },
                { v: 'cliq', label: t('co.cliq') },
                { v: 'bank_transfer', label: t('co.bank') },
              ].map((p) => (
                <label key={p.v} className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm transition-colors ${form.paymentMethod === p.v ? 'border-primary bg-accent' : 'hover:bg-accent/50'}`}>
                  <input type="radio" name="pm" className="accent-teal-700" checked={form.paymentMethod === p.v} onChange={() => setForm({ ...form, paymentMethod: p.v })} />
                  {p.label}
                </label>
              ))}
            </div>
            <div>
              <Label className="text-xs">{t('co.notes')}</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="mt-1" />
            </div>
            <div className="space-y-1.5 border-t pt-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">{t('common.subtotal')}</span><span className="tabular-nums" dir="ltr">{jod(grandTotal - groups.reduce((s, [b]) => s + shippingFor(b), 0))}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">{t('common.shipping')}</span><span className="tabular-nums" dir="ltr">{jod(groups.reduce((s, [b]) => s + shippingFor(b), 0))}</span></div>
              <div className="flex justify-between border-t pt-2 text-base font-extrabold">
                <span>{t('co.grandTotal')}</span>
                <span className="tabular-nums" dir="ltr">{jod(grandTotal)}</span>
              </div>
            </div>
            <Button className="w-full" size="lg" onClick={placeOrder} disabled={busy}>
              {busy ? t('common.loading') : t('co.placeOrder', { count: groups.length })}
            </Button>
            <p className="text-center text-[11px] text-muted-foreground">{t('co.commissionNote')}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}

const AR_CITIES: Record<string, string> = {
  Amman: 'عمّان', Zarqa: 'الزرقاء', Irbid: 'إربد', Aqaba: 'العقبة', Mafraq: 'المفرق',
  Jerash: 'جرش', Ajloun: 'عجلون', Madaba: 'مادبا', Balqa: 'البلقاء', Karak: 'الكرك',
  Tafilah: 'الطفيلة', "Ma'an": 'معان', Salt: 'السلط',
}
