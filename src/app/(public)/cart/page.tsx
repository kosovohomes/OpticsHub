'use client'

import Link from 'next/link'
import { useI18n } from '@/lib/i18n/provider'
import { useCartStore, groupByBusiness } from '@/lib/cart-store'
import { ProductName } from '@/components/shared/l10n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/shared/widgets'
import { ShoppingBag, Trash2, Info, ArrowRight } from 'lucide-react'
import { jod } from '@/lib/format'

export default function CartPage() {
  const { t, locale } = useI18n()
  const { items, remove, setQty, clear } = useCartStore()
  const groups = groupByBusiness(items)
  const grandTotal = items.reduce((s, i) => s + i.price * i.qty, 0)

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
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{t('cart.title')}</h1>
        <Button variant="ghost" size="sm" onClick={clear}>{t('cart.remove')} — {t('common.all')}</Button>
      </div>
      <p className="mb-6 flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
        <Info className="h-4 w-4 shrink-0" />
        {t('cart.splitNote')}
      </p>

      <div className="space-y-6">
        {Object.entries(groups).map(([bizId, groupItems]) => {
          const subtotal = groupItems.reduce((s, i) => s + i.price * i.qty, 0)
          return (
            <div key={bizId} className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{groupItems[0].businessName}</p>
                  <p className="text-xs text-muted-foreground">{t('cart.itemsFrom', { count: groupItems.length, shop: groupItems[0].businessName })}</p>
                </div>
                <span className="text-sm font-bold tabular-nums">{jod(subtotal)}</span>
              </div>
              <ul className="divide-y">
                {groupItems.map((i) => (
                  <li key={i.listingId} className="flex items-center gap-3 p-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {i.image && (
                         
                        <img src={i.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link href={`/products/${i.listingId}`} className="line-clamp-1 text-sm font-semibold hover:text-primary">
                        <ProductName nameEn={i.nameEn} nameAr={i.nameAr} />
                      </Link>
                      <p className="text-xs text-muted-foreground tabular-nums">{jod(i.price)}</p>
                    </div>
                    <Input
                      type="number" min={1} max={i.maxStock}
                      value={i.qty}
                      onChange={(e) => setQty(i.listingId, parseInt(e.target.value, 10) || 1)}
                      className="h-9 w-16 text-center tabular-nums" dir="ltr"
                    />
                    <span className="w-24 text-end text-sm font-bold tabular-nums" dir="ltr">{jod(i.price * i.qty)}</span>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground" onClick={() => remove(i.listingId)} aria-label={t('cart.remove')}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
        <div>
          <p className="text-sm text-muted-foreground">{t('co.grandTotal')}</p>
          <p className="text-2xl font-extrabold tabular-nums" dir="ltr">{jod(grandTotal)}</p>
        </div>
        <Button size="lg" asChild>
          <Link href="/checkout">
            {t('cart.checkout')} <ArrowRight className="ms-1.5 h-4 w-4 inline rtl:rotate-180" />
          </Link>
        </Button>
      </div>
      <p className="mt-3 text-center text-sm">
        <Link className="text-primary hover:underline" href="/products">{locale === 'ar' ? 'متابعة التسوق' : t('cart.continueShopping')}</Link>
      </p>
    </div>
  )
}
