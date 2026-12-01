import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { BizName } from '@/components/shared/l10n'
import { StatusBadge } from '@/components/shared/status-badge'
import { SectionTitle, EmptyState } from '@/components/shared/widgets'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DocReviewButtons, VerifyButtons } from '@/components/admin/admin-actions'
import { ShieldCheck, FileText, Building2 } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminVerificationPage() {
  const { t } = await getI18n()

  const [pending, all] = await Promise.all([
    db.business.findMany({
      where: { verificationStatus: 'pending' },
      include: {
        capabilities: true,
        documents: { orderBy: { createdAt: 'desc' } },
        memberships: { include: { user: { select: { fullName: true, email: true } } } },
        verificationEvents: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
      orderBy: { createdAt: 'asc' },
    }),
    db.business.findMany({
      where: { isVerified: true },
      include: { capabilities: true, documents: { where: { status: 'pending' } } },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    }),
  ])

  return (
    <div className="space-y-8">
      <h1 className="text-xl font-extrabold">{t('ad.verification')}</h1>

      <section>
        <SectionTitle>{`${t('ad.pendingVerifications')} (${pending.length})`}</SectionTitle>
        {pending.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="h-10 w-10" />} title={t('common.saved')} />
        ) : (
          <div className="space-y-4">
            {pending.map((b) => (
              <Card key={b.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
                    <Building2 className="h-4 w-4 text-primary" />
                    <BizName nameEn={b.tradeNameEn || b.legalNameEn} nameAr={b.tradeNameAr || b.legalNameAr} />
                    <Badge variant="outline" className="font-mono text-[10px]" dir="ltr">{b.slug}</Badge>
                    <Badge variant="outline">{b.capabilities.map((c) => (c.capability === 'retail_shop' ? t('dash.retailShop') : t('dash.wholesaleSupplier'))).join(', ')}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    {b.memberships.map((m) => `${m.user.fullName} (${m.user.email})`).join(', ') || '—'} · {b.city} · <span dir="ltr">{b.phone || b.whatsapp}</span>
                  </p>
                  <div className="overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('st.docType')}</TableHead>
                          <TableHead>{t('common.date')}</TableHead>
                          <TableHead>{t('st.docStatus')}</TableHead>
                          <TableHead className="text-end">{t('common.actions')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {b.documents.map((d) => (
                          <TableRow key={d.id}>
                            <TableCell className="text-sm font-medium">
                              <a className="inline-flex items-center gap-1.5 text-primary hover:underline" href={d.fileUrl} target="_blank" rel="noreferrer">
                                <FileText className="h-3.5 w-3.5" />
                                {d.documentType === 'trade_license' ? t('st.docTradeLicense') : d.documentType === 'professional_license' ? t('st.docProfessionalLicense') : d.documentType === 'tax_card' ? t('st.docTaxCard') : t('st.docOther')}
                              </a>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{d.createdAt.toISOString().slice(0, 10)}</TableCell>
                            <TableCell><StatusBadge status={d.status} kind="doc" /></TableCell>
                            <TableCell className="text-end"><DocReviewButtons businessId={b.id} docId={d.id} /></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {b.verificationEvents.slice(0, 2).map((ev) => (
                        <p key={ev.id}>{ev.eventType} · {ev.createdAt.toISOString().slice(0, 16).replace('T', ' ')}{ev.notes ? ` — ${ev.notes}` : ''}</p>
                      ))}
                    </div>
                    <VerifyButtons businessId={b.id} isVerified={b.isVerified} status={b.verificationStatus} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle>{t('ad.verifiedShops')}</SectionTitle>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('ad.businesses')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead>{t('st.docStatus')}</TableHead>
                <TableHead className="text-end">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {all.map((b) => (
                <TableRow key={b.id}>
                  <TableCell><BizName nameEn={b.tradeNameEn || b.legalNameEn} nameAr={b.tradeNameAr || b.legalNameAr} className="font-semibold" /></TableCell>
                  <TableCell><Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{t('common.verified')}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{b.documents.length > 0 ? `${b.documents.length} ${t('common.pending')}` : '—'}</TableCell>
                  <TableCell className="text-end"><VerifyButtons businessId={b.id} isVerified={b.isVerified} status={b.verificationStatus} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}
