import { notFound } from 'next/navigation'
import Link from 'next/link'
import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { BizName } from '@/components/shared/l10n'
import { RatingLine } from '@/components/shared/rating-stars'
import { Badge } from '@/components/ui/badge'
import { ShieldCheck, MapPin, Phone, Mail, Globe, Building2 } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { locale, t } = await getI18n()

  const shop = await db.business.findFirst({
    where: { slug, capabilities: { some: { capability: 'retail_shop', isActive: true } } },
    include: { _count: { select: { retailListings: { where: { isActive: true } } } } },
  })
  if (!shop || !shop.isActive) notFound()

  const listings = await db.retailListing.findMany({
    where: { businessId: shop.id, isActive: true, productMaster: { isActive: true } },
    include: {
      productMaster: { include: { brand: true, images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
    },
    orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
    take: 24,
  })

  const reviews = await db.review.findMany({
    where: { businessId: shop.id, isApproved: true, retailListingId: null },
    include: { customer: { select: { fullName: true } } },
    orderBy: { createdAt: 'desc' },
    take: 6,
  })

  const nameEn = shop.tradeNameEn || shop.legalNameEn
  const nameAr = shop.tradeNameAr || shop.legalNameAr

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-8">
      {/* banner */}
      <div className="overflow-hidden rounded-2xl border bg-card">
        <div className="aspect-[21/6] bg-muted">
          {shop.bannerUrl && (
             
            <img src={shop.bannerUrl} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 p-5">
          {shop.logoUrl && (
             
            <img src={shop.logoUrl} alt="" className="-mt-10 h-20 w-20 rounded-xl border-4 border-card object-cover shadow" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold"><BizName nameEn={nameEn} nameAr={nameAr} /></h1>
              {shop.isVerified && (
                <Badge variant="outline" className="border-teal-200 bg-teal-50 text-teal-700">
                  <ShieldCheck className="me-1 h-3 w-3" />{t('shop.verifiedSeller')}
                </Badge>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{shop.city} · {shop.address}</span>
              <RatingLine value={shop.ratingAvg} count={shop.ratingCount} />
              <span>{t('shop.productsCount', { count: shop._count.retailListings })}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        {/* catalogue */}
        <div>
          <h2 className="mb-4 text-lg font-bold">{t('shop.catalogue')}</h2>
          {listings.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t('shop.noCatalogue')}</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {listings.map((l) => (
                <Link key={l.id} href={`/products/${l.id}`} className="group overflow-hidden rounded-xl border bg-card transition-all hover:shadow-md">
                  <div className="aspect-[4/3] overflow-hidden bg-muted">
                    {l.productMaster.images[0] && (
                       
                      <img src={l.productMaster.images[0].url} alt="" className="h-full w-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                    )}
                  </div>
                  <div className="space-y-1 p-3">
                    <p className="line-clamp-1 text-sm font-semibold">{locale === 'ar' ? (l.shopSpecificTitleAr || l.productMaster.nameAr) : (l.shopSpecificTitleEn || l.productMaster.nameEn)}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-bold text-primary tabular-nums">{l.retailPrice.toFixed(3)} JOD</span>
                      {l.compareAtPrice && l.compareAtPrice > l.retailPrice && (
                        <span className="text-xs text-muted-foreground line-through tabular-nums">{l.compareAtPrice.toFixed(3)}</span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {reviews.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-4 text-lg font-bold">{t('shop.reviews')}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-xl border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">{r.customer?.fullName || t('review.anonymous')}</p>
                      <RatingLine value={r.rating} />
                    </div>
                    {r.title && <p className="mt-2 text-sm font-medium">{r.title}</p>}
                    {r.comment && <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{r.comment}</p>}
                    <p className="mt-2 text-xs text-muted-foreground">{r.createdAt.toISOString().slice(0, 10)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* sidebar */}
        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Building2 className="h-4 w-4 text-primary" />{t('shop.about')}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {(locale === 'ar' ? shop.descriptionAr : shop.descriptionEn) || '—'}
            </p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 text-sm font-bold">{t('shop.contact')}</h3>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" /><span dir="ltr">{shop.phone || shop.whatsapp}</span></li>
              <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" />{shop.email}</li>
              {shop.website && (
                <li className="flex items-center gap-2"><Globe className="h-3.5 w-3.5" /><a className="text-primary hover:underline" href={shop.website} target="_blank" rel="noreferrer">{shop.website}</a></li>
              )}
            </ul>
            <div className="mt-3 rounded-lg bg-muted p-3">
              <p className="text-xs font-semibold text-muted-foreground">{t('shop.openingHours')}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t('shop.hoursNote')}</p>
            </div>
            {(locale === 'en' ? shop.cliqAlias : shop.cliqAlias) && (
              <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50 p-3">
                <p className="text-xs text-teal-800">{t('shop.cliqNote', { alias: shop.cliqAlias! })}</p>
              </div>
            )}
          </div>
          <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            <p>{t('shop.memberSince')}: <span className="font-semibold text-foreground">{shop.createdAt.toISOString().slice(0, 10)}</span></p>
            <p className="mt-1">{t('ft.rights')}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
