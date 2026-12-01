import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { getSessionUser, getBusinessContext } from '@/lib/session'
import { capabilitiesOf } from '@/lib/permissions'
import { WholesaleBrowser, type WholesaleGate } from '@/components/marketplace/wholesale-browser'

export const dynamic = 'force-dynamic'

export default async function WholesalePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const initial: Record<string, string> = {}
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') initial[k] = v

  const [{ locale, t }, user, ctx] = await Promise.all([getI18n(), getSessionUser(), getBusinessContext()])

  let gate: WholesaleGate = { state: 'auth' }
  if (!user) {
    gate = { state: 'auth' }
  } else if (!ctx) {
    gate = { state: 'no_business' }
  } else if (!ctx.business.isVerified || !ctx.business.isActive) {
    gate = { state: 'unverified', verificationStatus: ctx.business.verificationStatus }
  } else {
    gate = { state: 'open' }
  }

  const categories = await db.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } })
  const suppliers = await db.business.findMany({
    where: { isVerified: true, isActive: true, capabilities: { some: { capability: 'wholesale_supplier' } } },
    select: { id: true, slug: true, legalNameAr: true, legalNameEn: true, tradeNameAr: true, tradeNameEn: true },
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold">{t('ws.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('ws.subtitle')}</p>
      </div>
      <WholesaleBrowser
        gate={gate}
        initial={initial}
        locale={locale}
        hasRetailCapability={ctx ? capabilitiesOf(ctx.business).includes('retail_shop') : false}
        categories={categories.map((c) => ({ id: c.id, label: locale === 'ar' ? c.nameAr : c.nameEn }))}
        suppliers={suppliers.map((s) => ({ id: s.id, slug: s.slug, label: locale === 'ar' ? (s.tradeNameAr || s.legalNameAr) : (s.tradeNameEn || s.legalNameEn) }))}
      />
    </div>
  )
}
