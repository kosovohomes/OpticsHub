import Link from 'next/link'
import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { getBusinessContext } from '@/lib/session'
import { capabilitiesOf } from '@/lib/permissions'
import { round3 } from '@/lib/orders'
import { StatusBadge } from '@/components/shared/status-badge'
import { StatCard, SectionTitle } from '@/components/shared/widgets'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ShoppingCart, TrendingUp, Percent, Package, Boxes, Inbox, ShoppingBag, AlertTriangle } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function DashboardOverviewPage() {
  const { t } = await getI18n()
  const ctx = await getBusinessContext()
  if (!ctx) return null
  const bizId = ctx.business.id
  const caps = capabilitiesOf(ctx.business)
  const isRetail = caps.includes('retail_shop')
  const isSupplier = caps.includes('wholesale_supplier')

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const [todayOrders, monthAgg, activeListings, pendingOrders, lowStock, recentOrders, monthCommission, activeOffers, incomingOpen, purchasesPending, unpaidAgg] = await Promise.all([
    isRetail ? db.retailOrder.count({ where: { businessId: bizId, createdAt: { gte: dayStart } } }) : Promise.resolve(0),
    isRetail ? db.retailOrder.aggregate({ where: { businessId: bizId, createdAt: { gte: monthStart }, status: { not: 'cancelled' } }, _sum: { totalAmount: true } }) : Promise.resolve(null),
    isRetail ? db.retailListing.count({ where: { businessId: bizId, isActive: true } }) : Promise.resolve(0),
    isRetail ? db.retailOrder.count({ where: { businessId: bizId, status: { in: ['pending', 'confirmed'] } } }) : Promise.resolve(0),
    isRetail ? db.retailListing.count({ where: { businessId: bizId, isActive: true, stockQuantity: { lte: 3 } } }) : Promise.resolve(0),
    isRetail ? db.retailOrder.findMany({ where: { businessId: bizId }, orderBy: { createdAt: 'desc' }, take: 6, include: { items: true } }) : Promise.resolve([]),
    isRetail ? db.retailCommissionLedger.aggregate({ where: { businessId: bizId, createdAt: { gte: monthStart } }, _sum: { commissionAmount: true } }) : Promise.resolve(null),
    isSupplier ? db.wholesaleOffer.count({ where: { businessId: bizId, isActive: true } }) : Promise.resolve(0),
    isSupplier ? db.wholesaleOrder.count({ where: { supplierBusinessId: bizId, status: { in: ['pending_supplier_confirmation', 'confirmed', 'preparing'] } } }) : Promise.resolve(0),
    isRetail ? db.wholesaleOrder.count({ where: { buyerBusinessId: bizId, status: 'pending_supplier_confirmation' } }) : Promise.resolve(0),
    isRetail ? db.wholesaleOrder.aggregate({ where: { buyerBusinessId: bizId, paymentStatus: { in: ['unpaid', 'partially_paid'] } }, _sum: { totalAmount: true } }) : Promise.resolve(null),
  ])

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">{t('dash.overview')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('ov.commissionRate')}: <span className="font-bold text-foreground">{ctx.business.commissionRate}%</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isRetail && (
            <>
              <Button size="sm" asChild><Link href="/dashboard/products"><Package className="me-1.5 h-3.5 w-3.5" />{t('dash.products')}</Link></Button>
              <Button size="sm" variant="outline" asChild><Link href="/dashboard/orders"><ShoppingCart className="me-1.5 h-3.5 w-3.5" />{t('dash.orders')}</Link></Button>
            </>
          )}
          {isSupplier && (
            <Button size="sm" asChild><Link href="/dashboard/wholesale/offers"><Boxes className="me-1.5 h-3.5 w-3.5" />{t('dash.wholesaleOffers')}</Link></Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isRetail && (
          <>
            <StatCard label={t('ov.todayOrders')} value={todayOrders} icon={<ShoppingCart className="h-4 w-4" />} />
            <StatCard label={t('ov.monthRevenue')} value={round3(monthAgg?._sum.totalAmount || 0).toFixed(3) + ' JOD'} icon={<TrendingUp className="h-4 w-4" />} />
            <StatCard label={t('ov.monthCommission')} value={round3(monthCommission?._sum.commissionAmount || 0).toFixed(3) + ' JOD'} icon={<Percent className="h-4 w-4" />} />
            <StatCard label={t('ov.activeListings')} value={activeListings} icon={<Package className="h-4 w-4" />} sub={`${t('ov.lowStock')}: ${lowStock}`} />
          </>
        )}
        {isSupplier && (
          <>
            <StatCard label={t('ov.activeOffers')} value={activeOffers} icon={<Boxes className="h-4 w-4" />} />
            <StatCard label={t('ov.openOrders')} value={incomingOpen} icon={<Inbox className="h-4 w-4" />} />
            <StatCard label={t('ov.pendingOrders')} value={pendingOrders} icon={<ShoppingCart className="h-4 w-4" />} />
            <StatCard label={t('dash.pendingVerification')} value={ctx.business.isVerified ? t('common.yes') : t('common.pending')} icon={ctx.business.isVerified ? undefined : <AlertTriangle className="h-4 w-4" />} />
          </>
        )}
        {isRetail && !isSupplier && (
          <>
            <StatCard label={t('ov.purchasesPending')} value={purchasesPending} icon={<ShoppingBag className="h-4 w-4" />} />
            <StatCard label={t('ov.unpaidTotal')} value={round3(unpaidAgg?._sum.totalAmount || 0).toFixed(3) + ' JOD'} icon={<Percent className="h-4 w-4" />} />
          </>
        )}
      </div>

      {isRetail && (
        <section>
          <SectionTitle action={<Link className="text-sm text-primary hover:underline" href="/dashboard/orders">{t('common.viewAll')}</Link>}>
            {t('ov.recentOrders')}
          </SectionTitle>
          <Card>
            <CardContent className="p-0">
              <ul className="divide-y">
                {recentOrders.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">{t('acc.noOrders')}</li>}
                {recentOrders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold" dir="ltr">{o.orderNumber}</p>
                      <p className="truncate text-xs text-muted-foreground">{o.customerName} · {o.items.length} {t('common.items')} · {o.createdAt.toISOString().slice(0, 10)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={o.status} />
                      <span className="text-sm font-bold tabular-nums" dir="ltr">{o.totalAmount.toFixed(3)} JOD</span>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}

      {!ctx.business.isVerified && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-amber-800"><AlertTriangle className="h-4 w-4" />{t('dash.pendingVerification')}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-amber-800">
            {t('wg.gateUnverified')} — <Link className="underline font-semibold" href="/dashboard/settings">{t('dash.settings')}</Link>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
