import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { BizName } from '@/components/shared/l10n'
import { RatingLine } from '@/components/shared/rating-stars'
import { Badge } from '@/components/ui/badge'
import { Glasses, ShieldCheck, MapPin } from 'lucide-react'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function ShopsPage() {
  const { locale, t } = await getI18n()
  const shops = await db.business.findMany({
    where: { isVerified: true, isActive: true, capabilities: { some: { capability: 'retail_shop' } } },
    include: { _count: { select: { retailListings: { where: { isActive: true } } } } },
    orderBy: [{ ratingCount: 'desc' }, { ratingAvg: 'desc' }],
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-extrabold">{t('shop.shopsTitle')}</h1>
      <p className="mb-6 text-sm text-muted-foreground">{t('shop.verifiedSeller')} · {t('shop.contact')} · {t('shop.catalogue')}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shops.map((s) => (
          <Link key={s.id} href={`/shops/${s.slug}`} className="overflow-hidden rounded-xl border bg-card transition-all hover:shadow-md hover:-translate-y-0.5">
            <div className="aspect-[21/9] overflow-hidden bg-muted">
              {s.bannerUrl ? (
                 
                <img src={s.bannerUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-full items-center justify-center"><Glasses className="h-8 w-8 text-muted-foreground" /></div>
              )}
            </div>
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-3">
                {s.logoUrl ? (
                   
                  <img src={s.logoUrl} alt="" className="h-11 w-11 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent"><Glasses className="h-5 w-5 text-primary" /></span>
                )}
                <div className="min-w-0">
                  <BizName nameEn={s.tradeNameEn || s.legalNameEn} nameAr={s.tradeNameAr || s.legalNameAr} className="block truncate font-bold" />
                  <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{s.city}</p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <RatingLine value={s.ratingAvg} count={s.ratingCount} />
                <Badge variant="outline" className="border-teal-200 bg-teal-50 text-teal-700">
                  <ShieldCheck className="me-1 h-3 w-3" />{t('common.verified')}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{t('shop.productsCount', { count: s._count.retailListings })}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
