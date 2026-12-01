import { notFound } from 'next/navigation'
import Link from 'next/link'
import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { getSessionUser, getBusinessContext } from '@/lib/session'
import { capabilitiesOf } from '@/lib/permissions'
import { OrderDialog } from '@/components/marketplace/order-dialog'
import { BizName } from '@/components/shared/l10n'
import { RatingLine } from '@/components/shared/rating-stars'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { OfferOrderButton } from '@/components/marketplace/offer-order-button'
import { Store, Boxes, MapPin, Mail, MessageCircle, ArrowRight } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function OfferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { locale, t } = await getI18n()
  const user = await getSessionUser()
  const ctx = await getBusinessContext()

  const offer = await db.wholesaleOffer.findUnique({
    where: { id },
    include: {
      business: { select: { id: true, slug: true, legalNameAr: true, legalNameEn: true, tradeNameAr: true, tradeNameEn: true, city: true, ratingAvg: true, ratingCount: true, isVerified: true, whatsapp: true, email: true } },
      productMaster: {
        include: {
          brand: true,
          category: true,
          images: { orderBy: { sortOrder: 'asc' } },
          attributeValues: { include: { attribute: true, option: true } },
        },
      },
      priceTiers: { orderBy: { minQuantity: 'asc' } },
    },
  })
  if (!offer || !offer.isActive || !offer.business.isVerified) notFound()

  const name = locale === 'ar' ? offer.productMaster.nameAr : offer.productMaster.nameEn
  const m = offer.productMaster
  const attrs = m.attributeValues.map((av) => ({
    label: locale === 'ar' ? av.attribute.nameAr : av.attribute.nameEn,
    value: av.option ? (locale === 'ar' ? av.option.labelAr : av.option.labelEn)
      : av.valueNumber !== null && av.valueNumber !== undefined ? `${av.valueNumber}${av.attribute.unit || ''}`
      : av.valueText || '',
  })).filter((a) => a.value)

  const offerData = {
    id: offer.id,
    sku: offer.sku,
    basePrice: offer.baseWholesalePrice,
    moq: offer.minOrderQuantity,
    increment: offer.quantityIncrement,
    stock: offer.stockQuantity,
    tiers: offer.priceTiers.map((tr) => ({ minQuantity: tr.minQuantity, maxQuantity: tr.maxQuantity, unitPrice: tr.unitPrice })),
    product: { id: m.id, nameEn: m.nameEn, nameAr: m.nameAr, modelCode: m.modelCode, brand: m.brand?.name || null, categorySlug: m.category?.slug || null, image: m.images[0]?.url || null },
    supplier: {
      id: offer.business.id, slug: offer.business.slug,
      nameEn: offer.business.tradeNameEn || offer.business.legalNameEn,
      nameAr: offer.business.tradeNameAr || offer.business.legalNameAr,
      city: offer.business.city, whatsapp: offer.business.whatsapp, email: offer.business.email,
    },
  }

  const gateOpen = !!user && !!ctx && ctx.business.isVerified && ctx.business.isActive
  const hasRetailCapability = ctx ? capabilitiesOf(ctx.business).includes('retail_shop') : false

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-8">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border bg-card">
            {m.images[0] && (
               
              <img src={m.images[0].url} alt={name} className="aspect-[4/3] w-full object-cover" />
            )}
          </div>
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
        </div>

        <div className="space-y-5">
          <div>
            <Badge variant="outline" className="border-primary/40 text-primary">{t('ws.offers')}</Badge>
            {m.brand && <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.brand.name}</p>}
            <h1 className="text-2xl font-extrabold leading-tight md:text-3xl">{name}</h1>
            {m.modelCode && <p className="mt-1 text-sm text-muted-foreground" dir="ltr">{m.modelCode}</p>}
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm">{t('ws.tierPricing')}</CardTitle></CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="pb-2 text-start font-medium">{t('ws.tierQtyFrom')}</th>
                    <th className="pb-2 text-end font-medium">{t('ws.tierUnitPrice')}</th>
                    <th className="pb-2 text-end font-medium">{t('ws.tierSave', { amount: '' })}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="py-2" dir="ltr">1 – {offer.minOrderQuantity - 1 >= 1 ? offer.minOrderQuantity - 1 : 0}</td>
                    <td className="py-2 text-end tabular-nums" dir="ltr">{offer.baseWholesalePrice.toFixed(3)} JOD</td>
                    <td className="py-2 text-end text-xs text-muted-foreground">{t('ws.basePrice')}</td>
                  </tr>
                  {offer.priceTiers.map((tr) => (
                    <tr key={tr.id} className="border-b last:border-0">
                      <td className="py-2 font-medium" dir="ltr">{tr.minQuantity} – {tr.maxQuantity ?? '∞'}</td>
                      <td className="py-2 text-end font-semibold tabular-nums text-primary" dir="ltr">{tr.unitPrice.toFixed(3)} JOD</td>
                      <td className="py-2 text-end text-xs text-emerald-600 tabular-nums" dir="ltr">
                        {tr.unitPrice < offer.baseWholesalePrice ? `-${(offer.baseWholesalePrice - tr.unitPrice).toFixed(3)}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2 text-sm">
            <Badge variant="outline" className="gap-1"><Boxes className="h-3 w-3" />{t('ws.moqValue', { count: offer.minOrderQuantity })}</Badge>
            {offer.quantityIncrement > 1 && <Badge variant="outline">{t('ws.increment', { count: offer.quantityIncrement })}</Badge>}
            {offer.stockQuantity !== null ? <Badge variant="outline">{t('ws.stockUnits', { count: offer.stockQuantity })}</Badge> : <Badge variant="outline">{t('ws.unlimitedStock')}</Badge>}
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Store className="h-4 w-4 text-primary" />
                <Link href={`/shops/${offer.business.slug}`} className="text-primary hover:underline">
                  <BizName nameEn={offerData.supplier.nameEn} nameAr={offerData.supplier.nameAr} />
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm text-muted-foreground">
              {offer.business.city && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{offer.business.city}</p>}
              <p className="text-xs"><MessageCircle className="me-1 inline h-3.5 w-3.5" /><span dir="ltr">{offer.business.whatsapp}</span></p>
              <p className="text-xs"><Mail className="me-1 inline h-3.5 w-3.5" />{offer.business.email}</p>
              <RatingLine value={offer.business.ratingAvg} count={offer.business.ratingCount} />
            </CardContent>
          </Card>

          {gateOpen ? (
            <OfferOrderButton offer={offerData} disabled={!hasRetailCapability} />
          ) : (
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground">{t('wg.gateBody')}</p>
              <Button className="mt-3" asChild>
                <Link href="/auth/login">{t('wg.loginCta')} <ArrowRight className="ms-1 h-4 w-4 inline rtl:rotate-180" /></Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
