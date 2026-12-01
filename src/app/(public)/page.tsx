import Link from 'next/link'
import { db } from '@/lib/db'
import { getI18n } from '@/lib/i18n'
import { ProductCard, type ProductCardItem } from '@/components/shared/product-card'
import { SectionTitle } from '@/components/shared/widgets'
import { RatingLine } from '@/components/shared/rating-stars'
import { BizName } from '@/components/shared/l10n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Glasses, Store, Truck, PackageSearch, ShieldCheck, ArrowRight } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const { locale, t } = await getI18n()

  const [featuredRaw, latestRaw, shops, cats, stats] = await Promise.all([
    db.retailListing.findMany({
      where: { isActive: true, isFeatured: true, business: { isVerified: true, isActive: true }, productMaster: { isActive: true } },
      include: {
        business: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, city: true, ratingAvg: true, ratingCount: true } },
        productMaster: { include: { brand: true, category: true, images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
      },
      orderBy: { soldCount: 'desc' },
      take: 8,
    }),
    db.retailListing.findMany({
      where: { isActive: true, business: { isVerified: true, isActive: true }, productMaster: { isActive: true } },
      include: {
        business: { select: { id: true, slug: true, legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true, city: true, ratingAvg: true, ratingCount: true } },
        productMaster: { include: { brand: true, category: true, images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    db.business.findMany({
      where: { isVerified: true, isActive: true, capabilities: { some: { capability: 'retail_shop' } } },
      orderBy: { ratingCount: 'desc' },
      take: 4,
    }),
    db.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    Promise.all([
      db.business.count({ where: { isVerified: true, capabilities: { some: { capability: 'retail_shop' } } } }),
      db.productMaster.count({ where: { isActive: true } }),
      db.business.count({ where: { isVerified: true, capabilities: { some: { capability: 'wholesale_supplier' } } } }),
      db.business.count({ where: { city: { not: null } } }),
    ]),
  ])

  const toCard = (r: (typeof featuredRaw)[number]): ProductCardItem => ({
    id: r.id,
    price: r.retailPrice,
    compareAt: r.compareAtPrice,
    stock: r.stockQuantity,
    nameEn: r.shopSpecificTitleEn || r.productMaster.nameEn,
    nameAr: r.shopSpecificTitleAr || r.productMaster.nameAr,
    brand: r.productMaster.brand?.name || null,
    image: r.productMaster.images[0]?.url || null,
    shop: {
      id: r.business.id, slug: r.business.slug,
      nameEn: r.business.tradeNameEn || r.business.legalNameEn,
      nameAr: r.business.tradeNameAr || r.business.legalNameAr,
      city: r.business.city, rating: r.business.ratingAvg, ratingCount: r.business.ratingCount, isVerified: true,
    },
  })

  const [shopsCount, productsCount, suppliersCount, citiesCount] = stats

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-14">
      {/* hero */}
      <section className="overflow-hidden rounded-2xl border bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 px-6 py-14 text-white md:px-14 md:py-20">
        <div className="max-w-2xl space-y-5">
          <Badge className="bg-white/15 text-white border-white/20 hover:bg-white/15">
            <ShieldCheck className="me-1.5 h-3.5 w-3.5" /> {t('shop.verifiedSeller')} · Amman · Irbid · Zarqa · Aqaba
          </Badge>
          <h1 className="text-3xl font-extrabold leading-tight md:text-5xl">{t('home.heroTitle')}</h1>
          <p className="text-base text-white/85 md:text-lg">{t('home.heroSubtitle')}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" variant="secondary" asChild className="bg-white text-teal-800 hover:bg-white/90">
              <Link href="/products">{t('home.ctaShop')} <ArrowRight className="ms-1.5 rtl:rotate-180 h-4 w-4 inline" /></Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white">
              <Link href="/wholesale">{t('home.ctaWholesale')}</Link>
            </Button>
          </div>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4 max-w-2xl">
          {[
            { v: shopsCount, l: t('home.statsShops') },
            { v: productsCount, l: t('home.statsProducts') },
            { v: suppliersCount, l: t('home.statsSuppliers') },
            { v: citiesCount, l: t('home.statsCities') },
          ].map((s) => (
            <div key={s.l} className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur">
              <p className="text-2xl font-bold tabular-nums">{s.v}+</p>
              <p className="text-xs text-white/75">{s.l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* categories */}
      <section>
        <SectionTitle action={<Link href="/products" className="text-sm text-primary hover:underline">{t('common.viewAll')}</Link>}>
          {t('home.categories')}
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {cats.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.id}`}
              className="group overflow-hidden rounded-xl border bg-card transition-all hover:shadow-md hover:-translate-y-0.5"
            >
              <div className="aspect-square overflow-hidden">
                {c.imageUrl && (
                   
                  <img src={c.imageUrl} alt={locale === 'ar' ? c.nameAr : c.nameEn} className="h-full w-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                )}
              </div>
              <p className="p-2.5 text-center text-xs font-semibold">{locale === 'ar' ? c.nameAr : c.nameEn}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* featured products */}
      <section>
        <SectionTitle action={<Link href="/products" className="text-sm text-primary hover:underline">{t('common.viewAll')}</Link>}>
          {t('home.featuredProducts')}
        </SectionTitle>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {featuredRaw.map((r) => <ProductCard key={r.id} p={toCard(r)} />)}
        </div>
      </section>

      {/* how it works */}
      <section className="rounded-2xl border bg-card p-6 md:p-10">
        <h2 className="mb-8 text-center text-2xl font-bold">{t('home.howItWorks')}</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: <PackageSearch className="h-6 w-6" />, title: t('home.step1Title'), body: t('home.step1Body') },
            { icon: <Store className="h-6 w-6" />, title: t('home.step2Title'), body: t('home.step2Body') },
            { icon: <Truck className="h-6 w-6" />, title: t('home.step3Title'), body: t('home.step3Body') },
          ].map((s, i) => (
            <div key={s.title} className="relative rounded-xl bg-background p-5">
              <span className="absolute top-4 end-5 text-4xl font-black text-accent select-none">{i + 1}</span>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">{s.icon}</div>
              <h3 className="font-bold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* shops */}
      <section>
        <SectionTitle action={<Link href="/shops" className="text-sm text-primary hover:underline">{t('common.viewAll')}</Link>}>
          {t('home.featuredShops')}
        </SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {shops.map((s) => (
            <Link key={s.id} href={`/shops/${s.slug}`} className="rounded-xl border bg-card p-4 transition-all hover:shadow-md hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                {s.logoUrl ? (
                   
                  <img src={s.logoUrl} alt="" className="h-11 w-11 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent"><Glasses className="h-5 w-5 text-primary" /></span>
                )}
                <div className="min-w-0">
                  <BizName nameEn={s.tradeNameEn || s.legalNameEn} nameAr={s.tradeNameAr || s.legalNameAr} className="block truncate text-sm font-bold" />
                  <p className="text-xs text-muted-foreground">{s.city}</p>
                </div>
              </div>
              <div className="mt-3"><RatingLine value={s.ratingAvg} count={s.ratingCount} /></div>
            </Link>
          ))}
        </div>
      </section>

      {/* wholesale promo */}
      <section className="grid items-center gap-6 rounded-2xl border bg-card p-6 md:grid-cols-2 md:p-10">
        <div className="space-y-4">
          <Badge variant="outline" className="border-primary/40 text-primary">{t('home.forShops')} / {t('home.forSuppliers')}</Badge>
          <h2 className="text-2xl font-bold md:text-3xl">{t('home.wholesaleTitle')}</h2>
          <p className="text-muted-foreground leading-relaxed">{t('home.wholesaleBody')}</p>
          <div className="flex flex-wrap gap-6 pt-1 text-sm">
            <div><p className="font-bold">{t('home.forShops')}</p><p className="text-muted-foreground">{t('home.shopsBody')}</p></div>
            <div><p className="font-bold">{t('home.forSuppliers')}</p><p className="text-muted-foreground">{t('home.suppliersBody')}</p></div>
          </div>
          <div className="flex gap-3">
            <Button asChild><Link href="/wholesale">{t('home.wholesaleCta')}</Link></Button>
            <Button variant="outline" asChild><Link href="/auth/register?tab=business">{t('home.becomePartner')}</Link></Button>
          </div>
        </div>
        <div className="rounded-xl border bg-gradient-to-br from-teal-600 to-emerald-500 p-8 text-white">
          <p className="text-sm font-medium text-white/80">{t('ws.tierPricing')}</p>
          <div className="mt-4 space-y-2 font-mono text-sm" dir="ltr">
            <div className="flex justify-between rounded-lg bg-white/10 px-3 py-2"><span>12 – 47 units</span><span>8.500 JOD</span></div>
            <div className="flex justify-between rounded-lg bg-white/10 px-3 py-2"><span>48 – 95 units</span><span>7.750 JOD</span></div>
            <div className="flex justify-between rounded-lg bg-white/15 px-3 py-2 font-bold"><span>96+ units</span><span>7.000 JOD</span></div>
          </div>
          <p className="mt-4 text-xs text-white/70">{t('ws.moqValue', { count: 12 })} · {t('wo.oneSupplierNote')}</p>
        </div>
      </section>

      {/* new arrivals */}
      <section>
        <SectionTitle action={<Link href="/products" className="text-sm text-primary hover:underline">{t('common.viewAll')}</Link>}>
          {t('home.newArrivals')}
        </SectionTitle>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {latestRaw.slice(0, 8).map((r) => <ProductCard key={r.id} p={toCard(r)} />)}
        </div>
      </section>
    </div>
  )
}
