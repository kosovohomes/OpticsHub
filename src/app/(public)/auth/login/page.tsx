'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Glasses, LogIn, ShieldCheck, Store, Package2, User, Loader2, UserCheck } from 'lucide-react'
import { toast } from 'sonner'

const DEMO_ACCOUNTS = [
  { email: 'admin@opticshub.jo', icon: <ShieldCheck className="h-4 w-4" />, key: 'auth.demoAdmin' },
  { email: 'customer@opticshub.jo', icon: <User className="h-4 w-4" />, key: 'auth.demoCustomer' },
  { email: 'shop1@opticshub.jo', icon: <Store className="h-4 w-4" />, key: 'auth.demoShopOwner' },
  { email: 'supplier1@opticshub.jo', icon: <Package2 className="h-4 w-4" />, key: 'auth.demoSupplier' },
  { email: 'shop3@opticshub.jo', icon: <UserCheck className="h-4 w-4" />, key: 'auth.demoPendingShop' },
  { email: 'staff1@opticshub.jo', icon: <UserCheck className="h-4 w-4" />, key: 'auth.demoStaff' },
] as const

export default function LoginPage() {
  const { t } = useI18n()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const login = async (em: string, pw: string, label?: string) => {
    setBusy(label || 'form')
    try {
      await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: em, password: pw }) })
      router.push('/')
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message === 'INVALID_CREDENTIALS' ? t('auth.invalidCredentials') : t('err.generic'))
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10 md:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Glasses className="h-5 w-5" />
          </div>
          <CardTitle>{t('auth.loginTitle')}</CardTitle>
          <CardDescription>{t('common.appName')} — {t('common.tagline')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => { e.preventDefault(); login(email, password) }}
            className="space-y-4"
          >
            <div>
              <Label className="text-xs">{t('common.email')}</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" dir="ltr" required />
            </div>
            <div>
              <Label className="text-xs">{t('auth.password')}</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" dir="ltr" required />
            </div>
            <Button type="submit" className="w-full" disabled={busy === 'form'}>
              {busy === 'form' ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <LogIn className="me-2 h-4 w-4" />}
              {t('auth.loginCta')}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {t('auth.noAccount')}{' '}
              <Link className="font-semibold text-primary hover:underline" href="/auth/register">{t('auth.registerCta')}</Link>
            </p>
          </form>
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('auth.demoAccounts')}</CardTitle>
          <CardDescription>{t('auth.demoHint')} <span className="font-mono" dir="ltr">Demo1234!</span></CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {DEMO_ACCOUNTS.map((d) => (
            <button
              key={d.email}
              onClick={() => login(d.email, 'Demo1234!', d.email)}
              disabled={!!busy}
              className="flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors hover:bg-accent disabled:opacity-50"
            >
              <span className="text-primary">{d.icon}</span>
              <span className="flex-1 text-start">{t(d.key as 'auth.demoAdmin')}</span>
              <span className="font-mono text-xs text-muted-foreground" dir="ltr">{d.email}</span>
              {busy === d.email && <Loader2 className="h-4 w-4 animate-spin" />}
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
