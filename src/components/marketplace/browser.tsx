'use client'

import { useCallback, useMemo, useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { ProductCard, type ProductCardItem } from '@/components/shared/product-card'
import { EmptyState } from '@/components/shared/widgets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { Filter, Search, SlidersHorizontal, PackageSearch } from 'lucide-react'

export type ProductsResponse = { items: ProductCardItem[]; total: number; page: number; limit: number }

type Props = {
  initial: Record<string, string>
  locale: string
  categories: { id: string; label: string }[]
  brands: { id: string; name: string }[]
  cities: string[]
  attrFilters: { code: string; label: string; options: { value: string; label: string }[] }[]
}

export function MarketplaceBrowser({ initial, locale, categories, brands, cities, attrFilters }: Props) {
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const [params, setParams] = useState<Record<string, string>>(initial)
  const [q, setQ] = useState(initial.q || '')
  const [sheetOpen, setSheetOpen] = useState(false)

  const query = useMemo(() => {
    const usp = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) usp.set(k, v)
    return usp.toString()
  }, [params])

  const { data, loading } = useApi<ProductsResponse>(
    useCallback(() => api<ProductsResponse>(`/api/products?${query}`), [query]),
    [query]
  )

  const update = (patch: Record<string, string | undefined>) => {
    setParams((prev) => {
      const next = { ...prev }
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === '') delete next[k]
        else next[k] = v
      }
      const usp = new URLSearchParams()
      for (const [k, v] of Object.entries(next)) if (v) usp.set(k, v)
      router.replace(`${pathname}?${usp.toString()}`, { scroll: false })
      return next
    })
  }

  useEffect(() => {
    const handler = setTimeout(() => {
      if ((params.q || '') !== q) update({ q: q || undefined })
    }, 400)
    return () => clearTimeout(handler)
     
  }, [q])

  const minP = params.minPrice ? parseInt(params.minPrice, 10) : 0
  const maxP = params.maxPrice ? parseInt(params.maxPrice, 10) : 200
  const activeFilterCount = Object.keys(params).filter((k) => !['sort', 'q', 'page'].includes(k)).length

  const FilterBody = (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('mp.filterCategory')}</p>
        <div className="space-y-1">
          <button className={`block w-full rounded-md px-2 py-1.5 text-start text-sm ${!params.category ? 'bg-accent font-medium' : 'hover:bg-accent/60'}`} onClick={() => update({ category: undefined })}>
            {t('common.all')}
          </button>
          {categories.map((c) => (
            <button key={c.id} className={`block w-full rounded-md px-2 py-1.5 text-start text-sm ${params.category === c.id ? 'bg-accent font-medium' : 'hover:bg-accent/60'}`} onClick={() => update({ category: c.id })}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('mp.filterBrand')}</p>
        <Select value={params.brand || 'all'} onValueChange={(v) => update({ brand: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            {brands.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {attrFilters.map((f) => (
        <div key={f.code}>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">{f.label}</p>
          <Select
            value={params[f.code] || 'all'}
            onValueChange={(v) => update({ [f.code]: v === 'all' ? undefined : v })}
          >
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common.any')}</SelectItem>
              {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ))}

      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('mp.filterCity')}</p>
        <Select value={params.city || 'all'} onValueChange={(v) => update({ city: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            {cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('mp.filterPrice')} (JOD)</p>
        <Slider
          min={0} max={200} step={5}
          value={[minP, maxP]}
          onValueChange={([lo, hi]) => update({ minPrice: String(lo), maxPrice: String(hi) })}
          className="my-2"
        />
        <div className="flex justify-between text-xs text-muted-foreground tabular-nums"><span>{minP}</span><span>{maxP}+</span></div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('mp.filterMinRating')}</p>
        <div className="flex gap-1.5">
          {['', '3', '4', '4.5'].map((r) => (
            <button key={r || 'any'} onClick={() => update({ minRating: r || undefined })}
              className={`flex-1 rounded-md border px-2 py-1.5 text-xs ${params.minRating === r ? 'border-primary bg-accent font-semibold' : 'hover:bg-accent/60'}`}>
              {r ? `${r}+` : t('common.any')}
            </button>
          ))}
        </div>
      </div>

      <Button variant="outline" className="w-full" onClick={() => { setParams({}); setQ(''); router.replace(pathname) }}>
        <SlidersHorizontal className="me-2 h-4 w-4" /> {t('common.reset')}
      </Button>
    </div>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      {/* desktop filters */}
      <aside className="hidden lg:block">
        <div className="sticky top-20 rounded-xl border bg-card p-4 max-h-[80vh] overflow-y-auto scroll-thin">
          <h2 className="mb-4 flex items-center gap-2 font-bold"><Filter className="h-4 w-4" /> {t('common.filters')}</h2>
          {FilterBody}
        </div>
      </aside>

      <div>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} className="ps-9" />
          </div>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" className="lg:hidden">
                <Filter className="me-2 h-4 w-4" />
                {t('common.filters')}
                {activeFilterCount > 0 && <span className="ms-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{activeFilterCount}</span>}
              </Button>
            </SheetTrigger>
            <SheetContent side={locale === 'ar' ? 'right' : 'left'} className="w-80 overflow-y-auto scroll-thin">
              <SheetTitle className="flex items-center gap-2"><Filter className="h-4 w-4" />{t('common.filters')}</SheetTitle>
              <div className="mt-4">{FilterBody}</div>
            </SheetContent>
          </Sheet>
          <Select value={params.sort || 'newest'} onValueChange={(v) => update({ sort: v === 'newest' ? undefined : v })}>
            <SelectTrigger className="w-44"><SelectValue placeholder={t('mp.sortBy')} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t('mp.sortNewest')}</SelectItem>
              <SelectItem value="price_asc">{t('mp.sortPriceAsc')}</SelectItem>
              <SelectItem value="price_desc">{t('mp.sortPriceDesc')}</SelectItem>
              <SelectItem value="rating">{t('mp.sortRating')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <p className="mb-4 text-sm text-muted-foreground">{t('mp.resultsCount', { count: data?.total ?? 0 })}</p>

        {loading && !data ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-muted" />)}
          </div>
        ) : data && data.items.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {data.items.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        ) : (
          <EmptyState k="common.noResults" icon={<PackageSearch className="h-10 w-10" />} />
        )}
      </div>
    </div>
  )
}
