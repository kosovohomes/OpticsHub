'use client'

import { useI18n } from '@/lib/i18n/provider'
import { Button } from '@/components/ui/button'
import { useCartStore } from '@/lib/cart-store'
import { ShoppingBag, Plus } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { RatingLine } from '@/components/shared/rating-stars'
import { ProductName, BizName } from '@/components/shared/l10n'
import { jod } from '@/lib/format'

export type ProductCardItem = {
  id: string
  price: number
  compareAt: number | null
  stock: number
  nameEn: string
  nameAr: string
  brand: string | null
  image: string | null
  shop: { id: string; slug: string; nameEn: string; nameAr: string; city: string | null; rating: number; ratingCount: number; isVerified: boolean }
}

export function ProductCard({ p, href }: { p: ProductCardItem; href?: string }) {
  const { t, locale } = useI18n()
  const add = useCartStore((s) => s.add)

  const addToCart = (e: React.MouseEvent) => {
    e.preventDefault()
    if (p.stock <= 0) return
    add({
      listingId: p.id,
      businessId: p.shop.id,
      businessName: locale === 'ar' ? p.shop.nameAr : p.shop.nameEn,
      businessSlug: p.shop.slug,
      nameEn: p.nameEn,
      nameAr: p.nameAr,
      price: p.price,
      maxStock: p.stock,
      image: p.image,
    })
    toast.success(t('product.added'))
  }

  const discount = p.compareAt && p.compareAt > p.price ? Math.round(((p.compareAt - p.price) / p.compareAt) * 100) : null

  return (
    <Link
      href={href || `/products/${p.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-all hover:shadow-md hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {p.image ? (
           
          <img src={p.image} alt={locale === 'ar' ? p.nameAr : p.nameEn} className="h-full w-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground"><ShoppingBag className="h-8 w-8" /></div>
        )}
        {discount !== null && (
          <span className="absolute top-2 start-2 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
            -{discount}%
          </span>
        )}
        {p.stock <= 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="rounded-md bg-white/90 px-3 py-1 text-xs font-semibold text-stone-800">{t('product.outOfStock')}</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {p.brand && <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{p.brand}</p>}
        <ProductName nameEn={p.nameEn} nameAr={p.nameAr} className="line-clamp-2 text-sm font-semibold leading-snug" />
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-bold text-primary tabular-nums">{jod(p.price)}</span>
          {p.compareAt && p.compareAt > p.price && (
            <span className="text-xs text-muted-foreground line-through tabular-nums">{jod(p.compareAt)}</span>
          )}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
          <div className="min-w-0">
            <BizName nameEn={p.shop.nameEn} nameAr={p.shop.nameAr} className="block max-w-[110px] truncate text-xs text-muted-foreground" />
            <RatingLine value={p.shop.rating} />
          </div>
          <Button size="icon" variant="secondary" className="h-9 w-9 shrink-0" onClick={addToCart} disabled={p.stock <= 0} aria-label={t('product.addToCart')}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Link>
  )
}
