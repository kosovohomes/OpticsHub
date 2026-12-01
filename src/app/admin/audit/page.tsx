import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { SectionTitle } from '@/components/shared/widgets'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export const dynamic = 'force-dynamic'

export default async function AdminAuditPage() {
  const { t } = await getI18n()
  const logs = await db.auditLog.findMany({
    include: {
      actorUser: { select: { fullName: true, email: true } },
      actorBusiness: { select: { legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 150,
  })

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">{t('ad.audit')}</h1>
      <p className="text-xs text-muted-foreground">{t('ft.rights')}</p>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('ad.auditTime')}</TableHead>
              <TableHead>{t('ad.auditAction')}</TableHead>
              <TableHead>{t('ad.auditActor')}</TableHead>
              <TableHead>{t('ad.auditEntity')}</TableHead>
              <TableHead>{t('ad.auditDetails')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{l.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</TableCell>
                <TableCell><Badge variant="outline" className="font-mono text-[10px]" dir="ltr">{l.action}</Badge></TableCell>
                <TableCell className="text-xs">
                  {l.actorUser?.fullName || '—'}
                  {l.actorBusiness && <span className="block text-muted-foreground">{l.actorBusiness.tradeNameEn || l.actorBusiness.legalNameEn}</span>}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground" dir="ltr">{l.entityType}{l.entityId ? ` · ${l.entityId.slice(0, 8)}…` : ''}</TableCell>
                <TableCell className="max-w-72">
                  <code className="block truncate rounded bg-muted px-2 py-1 text-[10px]" dir="ltr">
                    {(l.newValues ? JSON.stringify(l.newValues) : l.oldValues ? JSON.stringify(l.oldValues) : '') || '—'}
                  </code>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
