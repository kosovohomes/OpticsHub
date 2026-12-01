'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { useCartStore } from '@/lib/cart-store'
import { api } from '@/lib/client'
import type { Locale } from '@/lib/i18n/dictionaries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { ShoppingBag, Search, Menu, Glasses, LayoutDashboard, ShieldCheck, User, LogOut, Package, Store } from 'lucide-react'
import { toast } from 'sonner'

export type HeaderUser = {
  id: string
  fullName: string
  email: string
  platformRole: string
} | null

export type HeaderBusiness = {
  id: string
  nameEn: string
  nameAr: string
  isVerified: boolean
  capabilities: string[]
} | null

export function SiteHeader({ user, business }: { user: HeaderUser; business: HeaderBusiness }) {
  const { t, locale, setLocale } = useI18n()
  const router = useRouter()
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.qty, 0))
  // The cart lives in persisted localStorage — render its badge only after mount
  // to avoid a server/client hydration mismatch.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products')
    setOpen(false)
  }

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' })
    router.push('/')
    router.refresh()
  }

  const navLinks = (
    <>
      <Link href="/products" className="text-sm font-medium text-foreground/80 hover:text-foreground px-2 py-1.5 rounded-md hover:bg-accent transition-colors">
        {t('nav.marketplace')}
      </Link>
      <Link href="/shops" className="text-sm font-medium text-foreground/80 hover:text-foreground px-2 py-1.5 rounded-md hover:bg-accent transition-colors">
        {t('nav.shops')}
      </Link>
      <Link href="/wholesale" className="text-sm font-medium text-foreground/80 hover:text-foreground px-2 py-1.5 rounded-md hover:bg-accent transition-colors">
        {t('nav.wholesale')}
      </Link>
    </>
  )

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        {/* mobile menu */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side={locale === 'ar' ? 'right' : 'left'} className="w-72">
            <SheetTitle className="flex items-center gap-2">
              <Glasses className="h-5 w-5 text-primary" />
              {t('common.appName')}
            </SheetTitle>
            <nav className="mt-4 flex flex-col gap-1">{navLinks}</nav>
          </SheetContent>
        </Sheet>

        <Link href="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Glasses className="h-5 w-5" />
          </span>
          <span className="hidden sm:block">{t('common.appName')}</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1 ms-4">{navLinks}</nav>

        <form onSubmit={submitSearch} className="hidden lg:flex flex-1 items-center max-w-xl mx-4 relative">
          <Search className="absolute start-3 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} className="ps-9" />
        </form>

        <div className="flex flex-1 lg:hidden" />

        {/* language */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5">
              {locale === 'ar' ? 'عربي' : 'EN'}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="text-xs">{t('common.language')}</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => setLocale('ar')}>العربية</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('en')}>English</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* cart */}
        <Button variant="ghost" size="icon" className="relative" asChild>
          <Link href="/cart" aria-label={t('nav.cart')}>
            <ShoppingBag className="h-5 w-5" />
            {mounted && cartCount > 0 && (
              <Badge className="absolute -top-1 -end-1 h-5 min-w-5 px-1 text-[10px] tabular-nums">{cartCount}</Badge>
            )}
          </Link>
        </Button>

        {/* user */}
        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground text-sm font-semibold">
                  {user.fullName.slice(0, 1)}
                </span>
                <span className="hidden md:block text-sm max-w-28 truncate">{user.fullName}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-xs text-muted-foreground">{user.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link href="/account"><User className="me-2 h-4 w-4" />{t('nav.myOrders')}</Link></DropdownMenuItem>
              {business && (
                <DropdownMenuItem asChild>
                  <Link href="/dashboard">
                    <LayoutDashboard className="me-2 h-4 w-4" />
                    {t('nav.dashboard')}
                    {business.isVerified && <ShieldCheck className="ms-auto h-4 w-4 text-primary" />}
                  </Link>
                </DropdownMenuItem>
              )}
              {!business && (
                <DropdownMenuItem asChild>
                  <Link href="/auth/register?tab=business"><Store className="me-2 h-4 w-4" />{t('nav.register')}</Link>
                </DropdownMenuItem>
              )}
              {user.platformRole === 'admin' && (
                <DropdownMenuItem asChild><Link href="/admin"><ShieldCheck className="me-2 h-4 w-4" />{t('nav.admin')}</Link></DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout}><LogOut className="me-2 h-4 w-4" />{t('nav.logout')}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild><Link href="/auth/login">{t('nav.login')}</Link></Button>
            <Button size="sm" asChild className="hidden sm:inline-flex"><Link href="/auth/register">{t('nav.register')}</Link></Button>
          </div>
        )}
      </div>

      {business?.capabilities?.includes('retail_shop') && (
        <div className="border-t bg-accent/40">
          <div className="mx-auto max-w-7xl px-4 py-1.5 text-xs text-muted-foreground flex items-center gap-2">
            <Package className="h-3.5 w-3.5" />
            <span className="truncate">
              {locale === 'ar' ? business.nameAr : business.nameEn}
              {' · '}
              <Link className="underline hover:text-foreground" href="/dashboard">{t('nav.dashboard')}</Link>
            </span>
          </div>
        </div>
      )}
    </header>
  )
}
