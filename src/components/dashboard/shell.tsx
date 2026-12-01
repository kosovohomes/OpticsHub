'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import {
  LayoutDashboard, Package, ShoppingCart, Truck, Users, Percent, Settings,
  Boxes, Inbox, ShoppingBag, Store, Home, Menu, ShieldCheck, ShieldAlert, Languages, LogOut,
} from 'lucide-react'
import { toast } from 'sonner'

export type DashBusiness = { id: string; nameEn: string; nameAr: string; isVerified: boolean; isCurrent: boolean }

type Props = {
  children: ReactNode
  businesses: DashBusiness[]
  businessName: { en: string; ar: string }
  slug: string
  isVerified: boolean
  verificationStatus: string
  isRetail: boolean
  isSupplier: boolean
  userName: string
  role: string
  permissions: Record<string, boolean>
  defaults: string[]
  commissionRate: number
  plan: string | null
}

export function DashboardShell(props: Props) {
  const { t, locale, setLocale } = useI18n()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' })
    router.push('/')
    router.refresh()
  }

  type NavItem = { href: string; labelKey: 'dash.overview' | 'dash.products' | 'dash.orders' | 'dash.shipping' | 'dash.team' | 'dash.commissions' | 'dash.settings' | 'dash.wholesaleOffers' | 'dash.wholesaleOrders' | 'dash.purchasing'; icon: React.ReactNode; show: boolean; badge?: string }

  const nav: { sectionKey: 'nav.businesses' | 'nav.wholesale' | 'nav.account'; items: NavItem[] }[] = [
    {
      sectionKey: 'nav.businesses',
      items: [
        { href: '/dashboard', labelKey: 'dash.overview', icon: <LayoutDashboard className="h-4 w-4" />, show: true },
        { href: '/dashboard/products', labelKey: 'dash.products', icon: <Package className="h-4 w-4" />, show: props.permissions.products && props.isRetail },
        { href: '/dashboard/orders', labelKey: 'dash.orders', icon: <ShoppingCart className="h-4 w-4" />, show: props.permissions.orders && props.isRetail },
        { href: '/dashboard/shipping', labelKey: 'dash.shipping', icon: <Truck className="h-4 w-4" />, show: props.permissions.shipping && props.isRetail },
        { href: '/dashboard/team', labelKey: 'dash.team', icon: <Users className="h-4 w-4" />, show: props.permissions.team },
        { href: '/dashboard/commissions', labelKey: 'dash.commissions', icon: <Percent className="h-4 w-4" />, show: props.permissions.commissions && props.isRetail },
        { href: '/dashboard/settings', labelKey: 'dash.settings', icon: <Settings className="h-4 w-4" />, show: props.permissions.settings },
      ],
    },
    {
      sectionKey: 'nav.wholesale',
      items: [
        { href: '/dashboard/wholesale/offers', labelKey: 'dash.wholesaleOffers', icon: <Boxes className="h-4 w-4" />, show: props.permissions.wholesaleOffers },
        { href: '/dashboard/wholesale/orders', labelKey: 'dash.wholesaleOrders', icon: <Inbox className="h-4 w-4" />, show: props.permissions.wholesaleOrders },
        { href: '/dashboard/purchasing', labelKey: 'dash.purchasing', icon: <ShoppingBag className="h-4 w-4" />, show: props.permissions.purchasing },
      ],
    },
  ]

  const NavLinks = (
    <nav className="space-y-5">
      {nav.map((section) => {
        const items = section.items.filter((i) => i.show)
        if (items.length === 0) return null
        return (
          <div key={section.sectionKey}>
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t(section.sectionKey)}</p>
            <ul className="space-y-0.5">
              {items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-medium text-foreground/75 transition-colors hover:bg-accent hover:text-foreground">
                    {i.icon}
                    {t(i.labelKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-muted/40">
      {/* desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-card lg:flex">
        <div className="border-b p-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground">
            <Store className="h-4 w-4" />
            {t('common.appName')}
          </Link>
          <div className="mt-3 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{locale === 'ar' ? props.businessName.ar : props.businessName.en}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-[10px]">{props.isRetail ? t('dash.retailShop') : ''}{props.isSupplier ? t('dash.wholesaleSupplier') : ''}</Badge>
                {props.isVerified ? (
                  <Badge variant="outline" className="border-teal-200 bg-teal-50 text-[10px] text-teal-700"><ShieldCheck className="me-0.5 h-3 w-3" />{t('dash.verifiedBadge')}</Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[10px] text-amber-700"><ShieldAlert className="me-0.5 h-3 w-3" />{t('dash.pendingVerification')}</Badge>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin p-3">{NavLinks}</div>
        <div className="border-t p-3 text-xs text-muted-foreground">
          <p className="truncate">{props.userName} · {props.role}</p>
          {props.plan && <p className="mt-0.5">{t('st.currentPlan')}: {props.plan}</p>}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side={locale === 'ar' ? 'right' : 'left'} className="w-72 overflow-y-auto scroll-thin">
              <SheetTitle>{locale === 'ar' ? props.businessName.ar : props.businessName.en}</SheetTitle>
              <div className="mt-4">{NavLinks}</div>
            </SheetContent>
          </Sheet>

          <h1 className="min-w-0 flex-1 truncate text-sm font-bold">{locale === 'ar' ? props.businessName.ar : props.businessName.en}</h1>

          <Button variant="ghost" size="sm" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')} className="gap-1.5 text-xs">
            <Languages className="h-4 w-4" />
            {locale === 'ar' ? 'EN' : 'عربي'}
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href={props.isRetail ? `/shops/${props.slug}` : '/wholesale'}>
              <Home className="me-1.5 h-3.5 w-3.5" />
              {props.isRetail ? t('dash.viewStorefront') : t('dash.viewPublicPage')}
            </Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <span className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-accent text-sm font-semibold">{props.userName.slice(0, 1)}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="text-xs">{props.userName} · {props.role}</DropdownMenuLabel>
              <DropdownMenuItem asChild><Link href="/account/orders">{t('nav.myOrders')}</Link></DropdownMenuItem>
              <DropdownMenuItem onClick={logout}><LogOut className="me-2 h-4 w-4" />{t('nav.logout')}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="flex-1 p-4 md:p-6">{props.children}</main>
      </div>
    </div>
  )
}
