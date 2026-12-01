'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Glasses, Store, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

const JORDAN_CITIES = ['Amman', 'Zarqa', 'Irbid', 'Aqaba', 'Mafraq', 'Jerash', 'Ajloun', 'Madaba', 'Balqa', 'Karak', 'Tafilah', "Ma'an", 'Salt']
const AR_CITIES: Record<string, string> = {
  Amman: 'عمّان', Zarqa: 'الزرقاء', Irbid: 'إربد', Aqaba: 'العقبة', Mafraq: 'المفرق',
  Jerash: 'جرش', Ajloun: 'عجلون', Madaba: 'مادبا', Balqa: 'البلقاء', Karak: 'الكرك',
  Tafilah: 'الطفيلة', "Ma'an": 'معان', Salt: 'السلط',
}

export default function RegisterPage() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const search = useSearchParams()
  const defaultTab = search.get('tab') === 'business' ? 'business' : 'customer'

  const [busy, setBusy] = useState(false)
  const [user, setUser] = useState({ fullName: '', email: '', phone: '', password: '', language: 'ar' })
  const [biz, setBiz] = useState({
    legalNameAr: '', legalNameEn: '', city: 'Amman', address: '',
    phone: '', whatsapp: '', description: '',
    retail: true, wholesale: false,
  })

  const finish = () => {
    router.push('/')
    router.refresh()
  }

  const registerCustomer = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: user.email, password: user.password, fullName: user.fullName,
          phone: user.phone || undefined, preferredLanguage: user.language,
        }),
      })
      finish()
    } catch (err) {
      const code = (err as Error).message
      toast.error(code === 'EMAIL_EXISTS' ? t('auth.emailExists') : t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const registerBusiness = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: user.email, password: user.password, fullName: user.fullName,
          phone: user.phone || undefined, preferredLanguage: user.language,
        }),
      })
      const capabilities = [biz.retail && 'retail_shop', biz.wholesale && 'wholesale_supplier'].filter(Boolean)
      await api('/api/businesses', {
        method: 'POST',
        body: JSON.stringify({
          legalNameAr: biz.legalNameAr || biz.legalNameEn,
          legalNameEn: biz.legalNameEn || biz.legalNameAr,
          city: biz.city,
          address: biz.address || undefined,
          phone: biz.phone || undefined,
          whatsapp: biz.whatsapp || biz.phone || user.phone,
          email: user.email,
          descriptionAr: biz.description || undefined,
          descriptionEn: biz.description || undefined,
          capabilities,
        }),
      })
      toast.success(t('wg.registerCta'))
      router.push('/dashboard/settings')
      router.refresh()
    } catch (err) {
      const code = (err as Error).message
      toast.error(code === 'EMAIL_EXISTS' ? t('auth.emailExists') : t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const userFields = (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <Label className="text-xs">{t('auth.fullName')} *</Label>
        <Input value={user.fullName} onChange={(e) => setUser({ ...user, fullName: e.target.value })} className="mt-1" required />
      </div>
      <div>
        <Label className="text-xs">{t('common.phone')}</Label>
        <Input value={user.phone} onChange={(e) => setUser({ ...user, phone: e.target.value })} className="mt-1" dir="ltr" placeholder="+962 7..." />
      </div>
      <div>
        <Label className="text-xs">{t('common.email')} *</Label>
        <Input type="email" value={user.email} onChange={(e) => setUser({ ...user, email: e.target.value })} className="mt-1" dir="ltr" required />
      </div>
      <div>
        <Label className="text-xs">{t('auth.password')} *</Label>
        <Input type="password" value={user.password} onChange={(e) => setUser({ ...user, password: e.target.value })} className="mt-1" dir="ltr" minLength={8} required />
      </div>
      <div>
        <Label className="text-xs">{t('auth.preferredLanguage')}</Label>
        <Select value={user.language} onValueChange={(v) => setUser({ ...user, language: v })}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ar">العربية</SelectItem>
            <SelectItem value="en">English</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Glasses className="h-5 w-5" />
          </div>
          <CardTitle>{t('auth.registerTitle')}</CardTitle>
          <CardDescription>{t('common.appName')} — {t('common.tagline')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue={defaultTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="customer">{t('nav.customers')}</TabsTrigger>
              <TabsTrigger value="business">{t('nav.businesses')}</TabsTrigger>
            </TabsList>

            <TabsContent value="customer">
              <form onSubmit={registerCustomer} className="mt-2 space-y-4">
                {userFields}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                  {t('auth.registerCta')}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="business">
              <form onSubmit={registerBusiness} className="mt-2 space-y-4">
                {userFields}
                <div className="rounded-xl border bg-muted/40 p-4 space-y-3">
                  <p className="flex items-center gap-2 text-sm font-bold"><Store className="h-4 w-4 text-primary" />{t('dash.createBusiness')}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs">{t('st.legalNameAr')} *</Label>
                      <Input value={biz.legalNameAr} onChange={(e) => setBiz({ ...biz, legalNameAr: e.target.value })} className="mt-1" required />
                    </div>
                    <div>
                      <Label className="text-xs">{t('st.legalNameEn')} *</Label>
                      <Input value={biz.legalNameEn} onChange={(e) => setBiz({ ...biz, legalNameEn: e.target.value })} className="mt-1" dir="ltr" required />
                    </div>
                    <div>
                      <Label className="text-xs">{t('common.city')}</Label>
                      <Select value={biz.city} onValueChange={(v) => setBiz({ ...biz, city: v })}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {JORDAN_CITIES.map((c) => <SelectItem key={c} value={c}>{locale === 'ar' ? AR_CITIES[c] || c : c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">{t('common.address')}</Label>
                      <Input value={biz.address} onChange={(e) => setBiz({ ...biz, address: e.target.value })} className="mt-1" />
                    </div>
                    <div>
                      <Label className="text-xs">{t('st.whatsapp')} *</Label>
                      <Input value={biz.whatsapp} onChange={(e) => setBiz({ ...biz, whatsapp: e.target.value })} className="mt-1" dir="ltr" placeholder="+962 79..." required />
                    </div>
                    <div>
                      <Label className="text-xs">{t('common.phone')}</Label>
                      <Input value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} className="mt-1" dir="ltr" />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">{t('common.description')}</Label>
                    <Textarea value={biz.description} onChange={(e) => setBiz({ ...biz, description: e.target.value })} rows={2} className="mt-1" />
                  </div>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-2">
                      <Checkbox checked={biz.retail} onCheckedChange={(v) => setBiz({ ...biz, retail: v === true })} />
                      {t('st.capRetail')}
                    </label>
                    <label className="flex items-center gap-2">
                      <Checkbox checked={biz.wholesale} onCheckedChange={(v) => setBiz({ ...biz, wholesale: v === true })} />
                      {t('st.capWholesale')}
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('st.verificationNote')}</p>
                </div>
                <Button type="submit" className="w-full" disabled={busy || (!biz.retail && !biz.wholesale)}>
                  {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                  {t('ft.registerBusiness')}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            {t('auth.haveAccount')}{' '}
            <Link className="font-semibold text-primary hover:underline" href="/auth/login">{t('auth.loginCta')}</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
