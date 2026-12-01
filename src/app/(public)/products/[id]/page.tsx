import { notFound } from 'next/navigation'
import Link from 'next/link'
import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { getSessionUser } from '@/lib/session'
import { AddToCartPanel } from '@/components/marketplace/add-to-cart'
import { ProductReviews } from '@/components/marketplace/reviews'
import { RatingLine } from '@/components/shared/rating-stars'
import { BizName } from '@/components/shared/l10n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ShieldCheck, MapPin, Store } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { locale, t } = await getI18n()
  const user = await getSessionUser()

  const listing = await db.retailListing.findUnique({
    where: { id },
    include: {
      business: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, city: true, ratingAvg: true, ratingCount: true, isVerified: true, isActive: true, whatsapp: true, email: true, cliqAlias: true } },
      productMaster: {
        include: {
          brand: true,
          category: true,
          images: { orderBy: { sortOrder: 'asc' } },
          attributeValues: { include: { attribute: true, option: true } },
        },
      },
      reviews: { where: { isApproved: true }, include: { customer: { select: { fullName: true } } }, orderBy: { createdAt: 'desc' } },
    },
  })
  if (!listing || !listing.isActive || !listing.business.isVerified || !listing.business.isActive) notFound()

  const m = listing.productMaster
  const name = locale === 'ar' ? (listing.shopSpecificTitleAr || m.nameAr) : (listing.shopSpecificTitleEn || m.nameEn)
  const desc = locale === 'ar' ? (m.descriptionAr || '') : (m.descriptionEn || '')
  const attrs = m.attributeValues.map((av) => ({
    label: locale === 'ar' ? av.attribute.nameAr : av.attribute.nameEn,
    value: av.option ? (locale === 'ar' ? av.option.labelAr : av.option.labelEn)
      : av.valueNumber !== null && av.valueNumber !== undefined ? `${av.valueNumber}${av.attribute.unit || ''}`
      : av.valueBoolean !== null && av.valueBoolean !== undefined ? (av.valueBoolean ? '✓' : '✗')
      : av.valueText || '',
  })).filter((a) => a.value)

  const related = await db.retailListing.findMany({
    where: { businessId: listing.business.id, isActive: true, id: { not: listing.id }, productMaster: { isActive: true } },
    include: {
      business: { select: { id: true, slug: true, tradeNameEn: true, tradeNameAr: true, legalNameEn: true, legalNameAr: true, city: true, ratingAvg: true, ratingCount: true } },
      productMaster: { include: { brand: true, images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
    },
    take: 4,
    orderBy: { soldCount: 'desc' },
  })

  const bizName = { nameEn: listing.business.tradeNameEn || listing.business.legalNameEn, nameAr: listing.business.tradeNameAr || listing.business.legalNameAr }
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-10">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* images */}
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border bg-card">
            {m.images[0] && (
               
              <img src={m.images[0].url} alt={name} className="aspect-[4/3] w-full object-cover" />
            )}
          </div>
          {m.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {m.images.slice(1).map((img) => (
                <div key={img.id} className="overflow-hidden rounded-xl border bg-card">
                  { }
                  <img src={img.url} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* info */}
        <div className="space-y-5">
          <div>
            {m.brand && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.brand.name}</p>}
            <h1 className="text-2xl font-extrabold leading-tight md:text-3xl">{name}</h1>
            {m.modelCode && <p className="mt-1 text-sm text-muted-foreground" dir="ltr">{t('product.modelCode')}: {m.modelCode}</p>}
            <div className="mt-2"><RatingLine value={listing.business.ratingAvg} count={listing.business.ratingCount} /></div>
          </div>

          <AddToCartPanel
            listing={{
              id: listing.id, price: listing.retailPrice, compareAt: listing.compareAtPrice,
              stock: listing.stockQuantity, nameEn: listing.shopSpecificTitleEn || m.nameEn, nameAr: listing.shopSpecificTitleAr || m.nameAr,
            }}
            shop={{ id: listing.business.id, slug: listing.business.slug, ...bizName }}
            sellerNote={locale === 'ar' ? bizName.nameAr : bizName.nameEn}
          />

          {/* seller identity — spec §5.1 */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Store className="h-4 w-4 text-primary" />
                {t('product.soldBy')}:
                <Link href={`/shops/${listing.business.slug}`} className="text-primary hover:underline">
                  <BizName nameEn={bizName.nameEn} nameAr={bizName.nameAr} />
                </Link>
                {listing.business.isVerified && (
                  <Badge variant="outline" className="border-teal-200 bg-teal-50 text-teal-700">
                    <ShieldCheck className="me-1 h-3 w-3" />{t('product.verifiedSeller')}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-1.5">
              {listing.business.city && (
                <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{listing.business.city} — {t('common.viewShop')}</p>
              )}
              <p className="text-xs">{t('common.phone')}: <span dir="ltr">{listing.business.whatsapp}</span></p>
              <p className="text-xs">{t('common.email')}: {listing.business.email}</p>
              <p className="text-xs">{t('product.perShopNote')}</p>
            </CardContent>
          </Card>

          {attrs.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">{t('product.specifications')}</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                  {attrs.map((a, i) => (
                    <div key={i} className="rounded-lg bg-muted/60 px-3 py-2">
                      <dt className="text-xs text-muted-foreground">{a.label}</dt>
                      <dd className="font-medium">{a.value}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}

          {desc && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">{t('product.description')}</CardTitle></CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">{desc}</CardContent>
            </Card>
          )}
        </div>
      </div>

      <ProductReviews
        listingId={listing.id}
        businessId={listing.business.id}
        reviews={listing.reviews.map((r) => ({
          id: r.id, rating: r.rating, title: r.title, comment: r.comment,
          isVerifiedPurchase: r.isVerifiedPurchase,
          author: r.customer?.fullName || t('review.anonymous'),
          createdAt: r.createdAt.toISOString(),
        }))}
        canReview={!!user}
      />

      {related.length > 0 && (
        <div>
          <h2 className="mb-4 text-lg font-bold">{t('product.related')}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {related.map((r) => (
              <Link key={r.id} href={`/products/${r.id}`} className="group overflow-hidden rounded-xl border bg-card transition-all hover:shadow-md">
                <div className="aspect-[4/3] overflow-hidden bg-muted">
                  {r.productMaster.images[0] && (
                     
                    <img src={r.productMaster.images[0].url} alt="" className="h-full w-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                  )}
                </div>
                <div className="p-3">
                  <p className="line-clamp-1 text-sm font-semibold">{locale === 'ar' ? r.productMaster.nameAr : r.productMaster.nameEn}</p>
                  <p className="mt-1 text-sm font-bold text-primary tabular-nums">{r.retailPrice.toFixed(3)} JOD</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-center">
        <Button variant="outline" asChild>
          <Link href={`/shops/${listing.business.slug}`}><Store className="me-2 h-4 w-4" />{t('product.visitShop')}</Link>
        </Button>
      </div>
    </div>
  )
}
