'use client'

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { EmptyState } from '@/components/shared/widgets'
import { BizName } from '@/components/shared/l10n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Lock, Store, Search, PackageSearch, Boxes } from 'lucide-react'
import { toast } from 'sonner'
import { jod } from '@/lib/format'
import { OrderDialog } from '@/components/marketplace/order-dialog'
import type { WholesaleGate, WholesaleOfferItem } from '@/lib/offer-types'

export type { WholesaleGate, WholesaleOfferItem }

type Props = {
  gate: WholesaleGate
  initial: Record<string, string>
  locale: string
  hasRetailCapability: boolean
  categories: { id: string; label: string }[]
  suppliers: { id: string; slug: string; label: string }[]
}

function GateCard({ gate }: { gate: WholesaleGate }) {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-xl rounded-2xl border bg-card p-8 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent">
        <Lock className="h-6 w-6 text-primary" />
      </div>
      <h2 className="text-xl font-bold">{t('wg.gateTitle')}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('wg.gateBody')}</p>
      {gate.state === 'unverified' && (
        <p className="mt-3 rounded-lg bg-accent p-3 text-sm">
          {gate.verificationStatus === 'pending' ? t('wg.gatePending') : t('wg.gateUnverified')}
        </p>
      )}
      <div className="mt-5 flex justify-center gap-3">
        <Button asChild><Link href="/auth/login">{t('wg.loginCta')}</Link></Button>
        <Button variant="outline" asChild><Link href="/auth/register?tab=business">{t('wg.registerCta')}</Link></Button>
      </div>
    </div>
  )
}

export function WholesaleBrowser({ gate, initial, hasRetailCapability, categories, suppliers }: Props) {
  const { t, locale } = useI18n()
  const [params, setParams] = useState<Record<string, string>>(initial)
  const [q, setQ] = useState(initial.q || '')
  const [ordering, setOrdering] = useState<WholesaleOfferItem | null>(null)

  const query = useMemo(() => {
    const usp = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) usp.set(k, v)
    return usp.toString()
  }, [params])

  const { data, loading } = useApi<{ gated: string | null; items: WholesaleOfferItem[] }>(
    useCallback(() => api(`/api/wholesale-offers?${query}`), [query]),
    [query],
    gate.state === 'open'
  )

  const effectiveGate: WholesaleGate | null = data?.gated
    ? (data.gated === 'AUTH' ? { state: 'auth' } : data.gated === 'NO_BUSINESS' ? { state: 'no_business' } : { state: 'unverified' })
    : null

  if (gate.state !== 'open' || effectiveGate) {
    return <GateCard gate={effectiveGate || gate} />
  }

  const update = (patch: Record<string, string | undefined>) => {
    setParams((prev) => {
      const next = { ...prev }
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === '') delete next[k]
        else next[k] = v
      }
      return next
    })
  }

  const items = data?.items || []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && update({ q: q || undefined })}
            placeholder={t('common.search')}
            className="ps-9"
          />
        </div>
        <Select value={params.category || 'all'} onValueChange={(v) => update({ category: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-44"><SelectValue placeholder={t('common.category')} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={params.supplier || 'all'} onValueChange={(v) => update({ supplier: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-52"><SelectValue placeholder={t('common.supplier')} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            {suppliers.map((s) => <SelectItem key={s.id} value={s.slug}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="secondary" onClick={() => update({ q: q || undefined })}>{t('common.apply')}</Button>
      </div>

      <p className="text-xs text-muted-foreground">{t('wo.oneSupplierNote')}</p>

      {loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-[5/3] animate-pulse rounded-xl bg-muted" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState k="common.noResults" icon={<PackageSearch className="h-10 w-10" />} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((o) => (
            <div key={o.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
              <div className="flex gap-3 p-3">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {o.product.image && (
                     
                    <img src={o.product.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold">{locale === 'ar' ? o.product.nameAr : o.product.nameEn}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{o.product.brand} {o.product.modelCode ? `· ${o.product.modelCode}` : ''}</p>
                  <Link href={`/wholesale/${o.id}`} className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline">
                    <Store className="h-3 w-3" />
                    <BizName nameEn={o.supplier.nameEn} nameAr={o.supplier.nameAr} />
                  </Link>
                </div>
              </div>
              <div className="mt-auto space-y-2.5 border-t bg-muted/40 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{t('ws.basePrice')}</span>
                  <span className="font-bold tabular-nums">{jod(o.basePrice)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="gap-1"><Boxes className="h-3 w-3" />{t('ws.moqValue', { count: o.moq })}</Badge>
                  {o.stock !== null ? (
                    <Badge variant="outline">{t('ws.stockUnits', { count: o.stock })}</Badge>
                  ) : (
                    <Badge variant="outline">{t('ws.unlimitedStock')}</Badge>
                  )}
                </div>
                {o.tiers.length > 0 && (
                  <div className="rounded-lg border bg-background px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground" dir="ltr">
                    {o.tiers.map((tr, i) => (
                      <span key={i}>
                        {i > 0 && ' · '}
                        {tr.minQuantity}{tr.maxQuantity ? `–${tr.maxQuantity}` : '+'}: <span className="font-semibold text-foreground">{tr.unitPrice.toFixed(3)}</span>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={() => {
                      if (!hasRetailCapability) {
                        toast.error(t('err.mustVerify'))
                        return
                      }
                      setOrdering(o)
                    }}
                  >
                    {t('ws.orderNow')}
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={`/wholesale/${o.id}`}>{t('common.details')}</Link>
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <OrderDialog offer={ordering} onClose={() => setOrdering(null)} />
    </div>
  )
}
