'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { SectionTitle, StatCard } from '@/components/shared/widgets'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { BadgeCheck, BadgeX, Upload, FileText, Loader2, Store } from 'lucide-react'
import { toast } from 'sonner'
import { dateStr } from '@/lib/format'

type Me = {
  businesses: { id: string; isVerified: boolean; verificationStatus: string; role: string; capabilities: string[] }[]
}

type Doc = { id: string; documentType: string; fileName: string | null; fileUrl: string; status: string; notes: string | null; reviewedAt: string | null; createdAt: string }

type BizDetails = {
  business: {
    legalNameAr: string; legalNameEn: string; tradeNameAr: string | null; tradeNameEn: string | null
    descriptionAr: string | null; descriptionEn: string | null; city: string | null; address: string | null
    phone: string | null; whatsapp: string; email: string; website: string | null
    cliqAlias: string | null; cliqIban: string | null; bankName: string | null; bankAccountName: string | null
    commissionRate: number
    subscriptions?: { plan?: { nameEn: string } }[]
  }
  role: string
}

const FIELDS: { key: string; labelKey: 'st.legalNameAr' | 'st.legalNameEn' | 'st.tradeNameAr' | 'st.tradeNameEn' | 'st.descAr' | 'st.descEn' | 'common.city' | 'common.address' | 'common.phone' | 'st.whatsapp' | 'common.email' | 'st.website' | 'st.cliqAlias' | 'st.cliqIban' | 'st.bankName' | 'st.bankAccountName' }[] = [
  { key: 'legalNameAr', labelKey: 'st.legalNameAr' },
  { key: 'legalNameEn', labelKey: 'st.legalNameEn' },
  { key: 'tradeNameAr', labelKey: 'st.tradeNameAr' },
  { key: 'tradeNameEn', labelKey: 'st.tradeNameEn' },
  { key: 'city', labelKey: 'common.city' },
  { key: 'address', labelKey: 'common.address' },
  { key: 'phone', labelKey: 'common.phone' },
  { key: 'whatsapp', labelKey: 'st.whatsapp' },
  { key: 'email', labelKey: 'common.email' },
  { key: 'website', labelKey: 'st.website' },
  { key: 'cliqAlias', labelKey: 'st.cliqAlias' },
  { key: 'cliqIban', labelKey: 'st.cliqIban' },
  { key: 'bankName', labelKey: 'st.bankName' },
  { key: 'bankAccountName', labelKey: 'st.bankAccountName' },
]

export default function DashboardSettingsPage() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const me = useApi<Me>(() => api('/api/auth/me'), [])
  const businessId = me.data?.businesses?.[0]?.id

  const details = useApi<BizDetails | null>(
    async () => (businessId ? api<BizDetails>(`/api/businesses/${businessId}`) : null),
    [businessId],
    !!businessId
  )
  const docs = useApi<Doc[]>(
    async () => (businessId ? api<Doc[]>(`/api/businesses/${businessId}/documents`) : []),
    [businessId],
    !!businessId
  )

  const [form, setForm] = useState<Record<string, string> | null>(null)
  const [desc, setDesc] = useState<{ ar: string; en: string } | null>(null)
  const [docForm, setDocForm] = useState<{ type: string; dataUrl: string; fileName: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // initialize the form once details arrive
  useEffect(() => {
    if (details.data?.business && form === null) {
      const b = details.data.business
      setForm({
        legalNameAr: b.legalNameAr, legalNameEn: b.legalNameEn,
        tradeNameAr: b.tradeNameAr || '', tradeNameEn: b.tradeNameEn || '',
        city: b.city || '', address: b.address || '',
        phone: b.phone || '', whatsapp: b.whatsapp, email: b.email, website: b.website || '',
        cliqAlias: b.cliqAlias || '', cliqIban: b.cliqIban || '', bankName: b.bankName || '', bankAccountName: b.bankAccountName || '',
      })
      setDesc({ ar: b.descriptionAr || '', en: b.descriptionEn || '' })
    }
     
  }, [details.data])

  const uploadDoc = async () => {
    if (!docForm || !businessId) return
    setBusy(true)
    try {
      await api(`/api/businesses/${businessId}/documents`, {
        method: 'POST',
        body: JSON.stringify({ documentType: docForm.type, fileUrl: docForm.dataUrl, fileName: docForm.fileName }),
      })
      toast.success(t('st.docUploaded'))
      setDocForm(null)
      docs.refresh()
      me.refresh()
    } catch (e) {
      toast.error((e as Error).message === 'FILE_TOO_LARGE' ? t('st.fileTooLarge') : t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const saveProfile = async () => {
    if (!form || !businessId) return
    setBusy(true)
    try {
      await api(`/api/businesses/${businessId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...form, descriptionAr: desc?.ar, descriptionEn: desc?.en }),
      })
      toast.success(t('st.profileSaved'))
      details.refresh()
      router.refresh()
    } catch (e) {
      toast.error(t('err.generic') + ` (${(e as Error).message})`)
    } finally {
      setBusy(false)
    }
  }

  const onFile = (f: File | null | undefined) => {
    if (!f) return
    if (f.size > 1024 * 1024) {
      toast.error(t('st.fileTooLarge'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => setDocForm({ type: docForm?.type || 'trade_license', dataUrl: String(reader.result), fileName: f.name })
    reader.readAsDataURL(f)
  }

  const biz = me.data?.businesses?.[0]

  return (
    <div className="space-y-6">
      <SectionTitle>{t('dash.settings')}</SectionTitle>

      {biz && (
        <Card className={biz.isVerified ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}>
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            {biz.isVerified ? <BadgeCheck className="h-6 w-6 text-emerald-600" /> : <BadgeX className="h-6 w-6 text-amber-600" />}
            <div className="flex-1">
              <p className="font-bold">{t('st.verificationSection')}</p>
              <p className="text-sm text-muted-foreground">
                {biz.isVerified ? t('st.verificationApproved') : biz.verificationStatus === 'pending' ? t('st.verificationPendingNote') : t('st.verificationDraftNote')}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {biz.capabilities.map((c) => (
                <Badge key={c} variant="outline">{c === 'retail_shop' ? t('st.capRetail') : t('st.capWholesale')}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* profile */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm"><Store className="h-4 w-4 text-primary" />{t('st.profileSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {form ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {FIELDS.filter((f) => f.key !== 'legalNameAr' && f.key !== 'legalNameEn').map((f) => (
                  <div key={f.key}>
                    <Label className="text-xs">{t(f.labelKey)}</Label>
                    <Input
                      value={form[f.key] || ''}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      className="mt-1"
                      dir={['email', 'website', 'phone', 'whatsapp', 'cliqIban', 'cliqAlias', 'bankAccountName', 'legalNameEn', 'tradeNameEn'].includes(f.key) ? 'ltr' : undefined}
                    />
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">{t('st.descAr')}</Label>
                  <Textarea value={desc?.ar || ''} onChange={(e) => setDesc({ ...desc!, ar: e.target.value })} rows={2} className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">{t('st.descEn')}</Label>
                  <Textarea value={desc?.en || ''} onChange={(e) => setDesc({ ...desc!, en: e.target.value })} rows={2} className="mt-1" dir="ltr" />
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={saveProfile} disabled={busy}>
                  {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                  {t('common.saveChanges')}
                </Button>
              </div>
            </>
          ) : (
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          )}
        </CardContent>
      </Card>

      {/* documents */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm"><FileText className="h-4 w-4 text-primary" />{t('st.docsTable')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">{t('st.verificationNote')}</p>

          <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/40 p-3">
            <div className="w-44">
              <Label className="text-xs">{t('st.docType')}</Label>
              <select
                value={docForm?.type || 'trade_license'}
                onChange={(e) => setDocForm({ type: e.target.value, dataUrl: docForm?.dataUrl || '', fileName: docForm?.fileName || '' })}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="trade_license">{t('st.docTradeLicense')}</option>
                <option value="professional_license">{t('st.docProfessionalLicense')}</option>
                <option value="tax_card">{t('st.docTaxCard')}</option>
                <option value="other">{t('st.docOther')}</option>
              </select>
            </div>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="me-2 h-4 w-4" />{t('st.uploadDoc')}
            </Button>
            <input ref={fileRef} type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => onFile(e.target.files?.[0])} />
            {docForm?.fileName && <span className="text-xs text-muted-foreground">{docForm.fileName}</span>}
            <Button onClick={uploadDoc} disabled={busy || !docForm?.dataUrl}>
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {t('common.save')}
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('st.docType')}</TableHead>
                  <TableHead>{t('common.date')}</TableHead>
                  <TableHead>{t('st.docStatus')}</TableHead>
                  <TableHead>{t('st.docNotes')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(docs.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground">{t('st.verificationDraftNote')}</TableCell></TableRow>
                )}
                {(docs.data || []).map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="text-sm font-medium">
                      <a className="text-primary hover:underline" href={d.fileUrl} target="_blank" rel="noreferrer">
                        {d.documentType === 'trade_license' ? t('st.docTradeLicense') : d.documentType === 'professional_license' ? t('st.docProfessionalLicense') : d.documentType === 'tax_card' ? t('st.docTaxCard') : t('st.docOther')}
                      </a>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dateStr(d.createdAt)}</TableCell>
                    <TableCell><StatusBadge status={d.status} kind="doc" /></TableCell>
                    <TableCell className="max-w-56 truncate text-xs text-muted-foreground">{d.notes || '—'}{d.reviewedAt ? ` · ${dateStr(d.reviewedAt)}` : ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {details.data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label={t('ov.commissionRate')} value={`${details.data.business.commissionRate}%`} />
          <StatCard label={t('st.currentPlan')} value={details.data.business.subscriptions?.[0]?.plan?.nameEn || t('st.noPlan')} />
        </div>
      )}
    </div>
  )
}
