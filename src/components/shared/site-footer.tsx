'use client'

import Link from 'next/link'
import { useI18n } from '@/lib/i18n/provider'
import { Glasses, ShieldCheck } from 'lucide-react'

export function SiteFooter() {
  const { t } = useI18n()
  return (
    <footer className="mt-auto border-t bg-card">
      <div className="mx-auto max-w-7xl px-4 py-10 grid gap-8 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Glasses className="h-4 w-4" />
            </span>
            {t('common.appName')}
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">{t('common.tagline')}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{t('ft.rights')}</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-3">{t('ft.forCustomers')}</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/products">{t('ft.b2c')}</Link></li>
            <li><Link className="hover:text-foreground" href="/shops">{t('nav.shops')}</Link></li>
            <li><Link className="hover:text-foreground" href="/account">{t('nav.myOrders')}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-3">{t('ft.forBusinesses')}</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/wholesale">{t('ft.b2b')}</Link></li>
            <li><Link className="hover:text-foreground" href="/auth/register?tab=business">{t('ft.registerBusiness')}</Link></li>
            <li><Link className="hover:text-foreground" href="/dashboard">{t('nav.dashboard')}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-3">{t('ft.demoLogins')}</h3>
          <p className="text-xs text-muted-foreground mb-2">{t('ft.demoLoginsNote')}</p>
          <ul className="space-y-1.5 text-xs text-muted-foreground font-mono" dir="ltr">
            <li>admin@opticshub.jo</li>
            <li>customer@opticshub.jo</li>
            <li>shop1@opticshub.jo</li>
            <li>supplier1@opticshub.jo</li>
            <li>shop3@opticshub.jo</li>
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" /> {t('shop.verifiedSeller')}
          </p>
        </div>
      </div>
    </footer>
  )
}
