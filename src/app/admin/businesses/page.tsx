import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { BizName } from '@/components/shared/l10n'
import { SectionTitle } from '@/components/shared/widgets'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CommissionDialog, PlanDialog, SuspendButton } from '@/components/admin/admin-actions'

export const dynamic = 'force-dynamic'

export default async function AdminBusinessesPage() {
  const { t } = await getI18n()

  const [businesses, plans] = await Promise.all([
    db.business.findMany({
      include: {
        capabilities: true,
        subscriptions: { include: { plan: true }, where: { status: 'active' }, take: 1 },
        _count: { select: { retailListings: true, wholesaleOffers: true, retailOrders: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { priceMonthly: 'asc' } }),
  ])

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">{t('ad.businesses')}</h1>
      <p className="text-xs text-muted-foreground">{t('cm.note')}</p>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('ad.businesses')}</TableHead>
              <TableHead>{t('st.capabilitiesSection')}</TableHead>
              <TableHead>{t('common.status')}</TableHead>
              <TableHead>{t('dp.productName')}</TableHead>
              <TableHead>{t('ov.commissionRate')}</TableHead>
              <TableHead>{t('st.currentPlan')}</TableHead>
              <TableHead className="text-end">{t('common.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {businesses.map((b) => (
              <TableRow key={b.id}>
                <TableCell>
                  <BizName nameEn={b.tradeNameEn || b.legalNameEn} nameAr={b.tradeNameAr || b.legalNameAr} className="font-semibold" />
                  <p className="font-mono text-[11px] text-muted-foreground" dir="ltr">{b.slug}</p>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {b.capabilities.filter((c) => c.isActive).map((c) => (
                      <Badge key={c.id} variant="outline" className="text-[10px]">{c.capability === 'retail_shop' ? t('dash.retailShop') : t('dash.wholesaleSupplier')}</Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="space-y-1">
                  <Badge variant="outline" className={b.isVerified ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                    {b.isVerified ? t('common.verified') : t('common.unverified')}
                  </Badge>
                  {!b.isActive && <Badge variant="outline" className="border-red-200 bg-red-50 text-red-600">{t('ad.suspendBusiness')}</Badge>}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground" dir="ltr">
                  {b._count.retailListings}L · {b._count.wholesaleOffers}O · {b._count.retailOrders}R
                </TableCell>
                <TableCell className="font-bold tabular-nums" dir="ltr">{b.commissionRate}%</TableCell>
                <TableCell className="text-xs">{b.subscriptions[0]?.plan ? (b.subscriptions[0].plan.nameEn) : t('st.noPlan')}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <CommissionDialog businessId={b.id} current={b.commissionRate} />
                    <PlanDialog
                      businessId={b.id}
                      currentPlanId={b.subscriptions[0]?.planId || null}
                      plans={plans.map((p) => ({ id: p.id, code: p.code, nameEn: p.nameEn, nameAr: p.nameAr }))}
                    />
                    <SuspendButton businessId={b.id} isActive={b.isActive} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
