'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/provider'
import { useCartStore } from '@/lib/cart-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { WhatsAppLink } from '@/components/marketplace/whatsapp-link'
import { ShoppingBag, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { jod } from '@/lib/format'

type Props = {
  listing: { id: string; price: number; compareAt: number | null; stock: number; nameEn: string; nameAr: string }
  shop: { id: string; slug: string; nameEn: string; nameAr: string }
  sellerNote: string
}

export function AddToCartPanel({ listing, shop, sellerNote }: Props) {
  const { t, locale } = useI18n()
  const add = useCartStore((s) => s.add)
  const [qty, setQty] = useState(1)

  const out = listing.stock <= 0
  const discount = listing.compareAt && listing.compareAt > listing.price
    ? Math.round(((listing.compareAt - listing.price) / listing.compareAt) * 100)
    : null

  const addToCart = () => {
    if (out) return
    add({
      listingId: listing.id,
      businessId: shop.id,
      businessName: locale === 'ar' ? shop.nameAr : shop.nameEn,
      businessSlug: shop.slug,
      nameEn: listing.nameEn,
      nameAr: listing.nameAr,
      price: listing.price,
      maxStock: listing.stock,
      image: null,
    }, qty)
    toast.success(t('product.added'))
  }

  return (
    <div className="rounded-2xl border bg-card p-4 space-y-4">
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-extrabold text-primary tabular-nums">{jod(listing.price)}</span>
        {listing.compareAt && listing.compareAt > listing.price && (
          <>
            <span className="text-sm text-muted-foreground line-through tabular-nums">{jod(listing.compareAt)}</span>
            <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-bold text-red-700">-{discount}%</span>
          </>
        )}
      </div>

      <p className="text-sm">
        {out ? (
          <span className="font-semibold text-red-600">{t('product.outOfStock')}</span>
        ) : listing.stock <= 5 ? (
          <span className="font-semibold text-amber-600">{t('product.lowStock', { count: listing.stock })}</span>
        ) : (
          <span className="font-semibold text-emerald-600">{t('product.inStock', { count: listing.stock })}</span>
        )}
      </p>

      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-lg border">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="-">
            <Minus className="h-4 w-4" />
          </Button>
          <Input
            className="h-9 w-14 border-0 text-center tabular-nums"
            value={qty}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10)
              setQty(Number.isNaN(v) ? 1 : Math.max(1, Math.min(v, Math.max(listing.stock, 1))))
            }}
            inputMode="numeric"
          />
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setQty((q) => Math.min(q + 1, Math.max(listing.stock, 1)))} aria-label="+">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <Button className="flex-1" onClick={addToCart} disabled={out} size="lg">
          <ShoppingBag className="me-2 h-4 w-4" />{t('product.addToCart')}
        </Button>
      </div>

      <WhatsAppLink phone={sellerNote} />
      <p className="text-xs text-muted-foreground">
        {t('product.contactSeller')} · <Link className="text-primary hover:underline" href={`/shops/${shop.slug}`}>{t('product.visitShop')}</Link>
      </p>
    </div>
  )
}
