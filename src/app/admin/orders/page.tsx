import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { StatusBadge } from '@/components/shared/status-badge'
import { BizName } from '@/components/shared/l10n'
import { SectionTitle } from '@/components/shared/widgets'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export const dynamic = 'force-dynamic'

export default async function AdminOrdersPage() {
  const { t } = await getI18n()
  const [retail, wholesale] = await Promise.all([
    db.retailOrder.findMany({
      include: {
        items: true,
        business: { select: { tradeNameEn: true, tradeNameAr: true, legalNameEn: true, legalNameAr: true } },
        customer: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    db.wholesaleOrder.findMany({
      include: {
        items: true,
        buyerBusiness: { select: { tradeNameEn: true, tradeNameAr: true, legalNameEn: true, legalNameAr: true } },
        supplierBusiness: { select: { tradeNameEn: true, tradeNameAr: true, legalNameEn: true, legalNameAr: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  ])

  return (
    <div className="space-y-8">
      <h1 className="text-xl font-extrabold">{t('ad.orders')}</h1>

      <section>
        <SectionTitle>{t('ad.retailTab')}</SectionTitle>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('acc.orderNumber')}</TableHead>
                <TableHead>{t('common.shop')}</TableHead>
                <TableHead>{t('do.customer')}</TableHead>
                <TableHead>{t('do.items')}</TableHead>
                <TableHead>{t('common.total')}</TableHead>
                <TableHead>{t('cm.amount')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead>{t('acc.paymentStatus')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {retail.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="font-mono text-xs font-bold" dir="ltr">{o.orderNumber}</TableCell>
                  <TableCell className="text-sm"><BizName nameEn={o.business.tradeNameEn || o.business.legalNameEn} nameAr={o.business.tradeNameAr || o.business.legalNameAr} /></TableCell>
                  <TableCell className="text-sm">{o.customerName}</TableCell>
                  <TableCell className="tabular-nums">{o.items.length}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">{o.totalAmount.toFixed(3)}</TableCell>
                  <TableCell className="tabular-nums text-primary" dir="ltr">{o.commissionAmount.toFixed(3)}</TableCell>
                  <TableCell><StatusBadge status={o.status} /></TableCell>
                  <TableCell><StatusBadge status={o.paymentStatus} kind="pay" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section>
        <SectionTitle>{t('ad.wholesaleTab')}</SectionTitle>
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('acc.orderNumber')}</TableHead>
                    <TableHead>{t('common.buyer')}</TableHead>
                    <TableHead>→ {t('common.supplier')}</TableHead>
                    <TableHead>{t('do.items')}</TableHead>
                    <TableHead>{t('common.total')}</TableHead>
                    <TableHead>{t('common.status')}</TableHead>
                    <TableHead>{t('acc.paymentStatus')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wholesale.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs font-bold" dir="ltr">{o.orderNumber}</TableCell>
                      <TableCell className="text-sm"><BizName nameEn={o.buyerBusiness.tradeNameEn || o.buyerBusiness.legalNameEn} nameAr={o.buyerBusiness.tradeNameAr || o.buyerBusiness.legalNameAr} /></TableCell>
                      <TableCell className="text-sm"><BizName nameEn={o.supplierBusiness.tradeNameEn || o.supplierBusiness.legalNameEn} nameAr={o.supplierBusiness.tradeNameAr || o.supplierBusiness.legalNameAr} /></TableCell>
                      <TableCell className="tabular-nums">{o.items.length}</TableCell>
                      <TableCell className="tabular-nums" dir="ltr">{o.totalAmount.toFixed(3)}</TableCell>
                      <TableCell><StatusBadge status={o.status} /></TableCell>
                      <TableCell><StatusBadge status={o.paymentStatus} kind="pay" /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
