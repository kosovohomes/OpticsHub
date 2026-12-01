import Link from 'next/link'
import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { round3 } from '@/lib/orders'
import { StatCard, SectionTitle } from '@/components/shared/widgets'
import { BizName } from '@/components/shared/l10n'
import { RatingLine } from '@/components/shared/rating-stars'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Building2, Users, ShoppingCart, Boxes, TrendingUp, Percent, ShieldCheck, Star, ScrollText, ArrowRight } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage() {
  const { t } = await getI18n()
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)

  const [businesses, users, retailOrders, wholesaleOrders, offers, gmv, commission, pendingVerifications, pendingReviews, recentAudit, monthCommission] = await Promise.all([
    db.business.findMany({ include: { capabilities: true }, orderBy: { createdAt: 'desc' } }),
    db.user.count(),
    db.retailOrder.count(),
    db.wholesaleOrder.count(),
    db.wholesaleOffer.count({ where: { isActive: true } }),
    db.retailOrder.aggregate({ _sum: { totalAmount: true, commissionAmount: true } }),
    db.retailOrder.aggregate({ _sum: { commissionAmount: true } }),
    db.business.count({ where: { verificationStatus: 'pending' } }),
    db.review.count({ where: { isApproved: false } }),
    db.auditLog.findMany({ include: { actorUser: { select: { fullName: true } } }, orderBy: { createdAt: 'desc' }, take: 8 }),
    db.retailCommissionLedger.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { commissionAmount: true } }),
  ])

  const verifiedShops = businesses.filter((b) => b.isVerified && b.capabilities.some((c) => c.capability === 'retail_shop')).length
  const suppliers = businesses.filter((b) => b.capabilities.some((c) => c.capability === 'wholesale_supplier')).length

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">{t('ad.overview')}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          {pendingVerifications > 0 && (
            <Link href="/admin/verification" className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-800">
              <ShieldCheck className="h-3.5 w-3.5" />{t('ad.pendingVerifications')}: <b>{pendingVerifications}</b>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          )}
          {pendingReviews > 0 && (
            <Link href="/admin/reviews" className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-teal-800">
              <Star className="h-3.5 w-3.5" />{t('ad.pendingReviews')}: <b>{pendingReviews}</b>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('ad.totalBusinesses')} value={businesses.length} icon={<Building2 className="h-4 w-4" />} sub={`${t('ad.verifiedShops')}: ${verifiedShops} · ${t('ad.suppliersCount')}: ${suppliers}`} />
        <StatCard label={t('ad.usersCount')} value={users} icon={<Users className="h-4 w-4" />} />
        <StatCard label={t('ad.retailOrdersCount')} value={retailOrders} icon={<ShoppingCart className="h-4 w-4" />} sub={`${t('ad.gmvRetail')}: ${round3(gmv._sum.totalAmount || 0).toFixed(3)} JOD`} />
        <StatCard label={t('ad.wholesaleOrdersCount')} value={wholesaleOrders} icon={<Boxes className="h-4 w-4" />} sub={`${t('ad.wholesaleOrdersCount')} offers: ${offers}`} />
        <StatCard label={t('ad.commissionEarned')} value={round3(commission._sum.commissionAmount || 0).toFixed(3) + ' JOD'} icon={<Percent className="h-4 w-4" />} sub={`${t('cm.thisMonth')}: ${round3(monthCommission._sum.commissionAmount || 0).toFixed(3)} JOD`} />
      </div>

      <section>
        <SectionTitle>{t('ad.businesses')}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {businesses.slice(0, 6).map((b) => (
            <Link key={b.id} href="/admin/businesses" className="rounded-xl border bg-card p-4 transition-all hover:shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <BizName nameEn={b.tradeNameEn || b.legalNameEn} nameAr={b.tradeNameAr || b.legalNameAr} className="truncate text-sm font-bold" />
                <Badge variant="outline" className={b.isVerified ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                  {b.isVerified ? t('common.verified') : t('common.pending')}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{b.capabilities.map((c) => (c.capability === 'retail_shop' ? t('dash.retailShop') : t('dash.wholesaleSupplier'))).join(' · ')}</span>
                <RatingLine value={b.ratingAvg} count={b.ratingCount} />
                <span dir="ltr">{b.commissionRate}%</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle action={<Link href="/admin/audit" className="text-sm text-primary hover:underline">{t('common.viewAll')}</Link>}>
          <span className="flex items-center gap-2"><ScrollText className="h-4 w-4" />{t('ad.audit')}</span>
        </SectionTitle>
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y text-sm">
              {recentAudit.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <span className="font-mono text-xs font-semibold text-primary" dir="ltr">{a.action}</span>
                  <span className="text-xs text-muted-foreground">{a.actorUser?.fullName || '—'} · {a.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
