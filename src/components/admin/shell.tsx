'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import {
  LayoutDashboard, Building2, ShieldCheck, ShoppingCart, Star, ScrollText, Languages, LogOut, Menu, Glasses,
} from 'lucide-react'

type NavItem = { href: string; labelKey: 'ad.overview' | 'ad.verification' | 'ad.businesses' | 'ad.orders' | 'ad.reviews' | 'ad.audit'; icon: React.ReactNode }

const NAV: NavItem[] = [
  { href: '/admin', labelKey: 'ad.overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/admin/verification', labelKey: 'ad.verification', icon: <ShieldCheck className="h-4 w-4" /> },
  { href: '/admin/businesses', labelKey: 'ad.businesses', icon: <Building2 className="h-4 w-4" /> },
  { href: '/admin/orders', labelKey: 'ad.orders', icon: <ShoppingCart className="h-4 w-4" /> },
  { href: '/admin/reviews', labelKey: 'ad.reviews', icon: <Star className="h-4 w-4" /> },
  { href: '/admin/audit', labelKey: 'ad.audit', icon: <ScrollText className="h-4 w-4" /> },
]

export function AdminShell({ userName, children }: { userName: string; children: ReactNode }) {
  const { t, locale, setLocale } = useI18n()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' })
    router.push('/')
    router.refresh()
  }

  const links = (
    <nav className="space-y-1">
      {NAV.map((i) => (
        <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground/75 transition-colors hover:bg-accent hover:text-foreground">
          {i.icon}
          {t(i.labelKey)}
        </Link>
      ))}
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-card lg:flex">
        <div className="border-b p-4">
          <Link href="/admin" className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Glasses className="h-4 w-4" /></span>
            {t('common.appName')}
          </Link>
          <Badge variant="outline" className="mt-2 border-teal-200 bg-teal-50 text-[10px] text-teal-700">Platform Admin</Badge>
        </div>
        <div className="flex-1 p-3">{links}</div>
        <div className="border-t p-3">
          <Link className="text-xs text-muted-foreground hover:text-foreground" href="/">{t('nav.home')} →</Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side={locale === 'ar' ? 'right' : 'left'} className="w-64">
              <SheetTitle>{t('nav.admin')}</SheetTitle>
              <div className="mt-4">{links}</div>
            </SheetContent>
          </Sheet>
          <h1 className="flex-1 text-sm font-bold">{t('nav.admin')}</h1>
          <Button variant="ghost" size="sm" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')} className="gap-1.5 text-xs">
            <Languages className="h-4 w-4" />
            {locale === 'ar' ? 'EN' : 'عربي'}
          </Button>
          <span className="text-sm text-muted-foreground">{userName}</span>
          <Button variant="ghost" size="icon" onClick={logout} aria-label={t('nav.logout')}><LogOut className="h-4 w-4" /></Button>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}
