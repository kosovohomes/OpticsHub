import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { MarketplaceBrowser } from '@/components/marketplace/browser'

export const dynamic = 'force-dynamic'

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const initial: Record<string, string> = {}
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') initial[k] = v

  const { locale } = await getI18n()
  const [categories, brands, cities, attrsWithOptions] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' }, select: { id: true, nameAr: true, nameEn: true } }),
    db.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    db.business.findMany({ where: { isVerified: true, isActive: true, capabilities: { some: { capability: 'retail_shop' } }, city: { not: null } }, distinct: ['city'], select: { city: true } }),
    db.attribute.findMany({
      where: { isActive: true, isFilterable: true, dataType: 'option', code: { in: ['gender', 'frame_shape', 'frame_material', 'lens_type', 'uv_protection', 'frame_size'] } },
      include: { options: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } },
      orderBy: { sortOrder: 'asc' },
    }),
  ])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <MarketplaceBrowser
        initial={initial}
        locale={locale}
        categories={categories.map((c) => ({ id: c.id, label: locale === 'ar' ? c.nameAr : c.nameEn }))}
        brands={brands}
        cities={cities.map((c) => c.city!)}
        attrFilters={attrsWithOptions.map((a) => ({
          code: a.code,
          label: locale === 'ar' ? a.nameAr : a.nameEn,
          options: a.options.map((o) => ({ value: o.value, label: locale === 'ar' ? o.labelAr : o.labelEn })),
        }))}
      />
    </div>
  )
}
