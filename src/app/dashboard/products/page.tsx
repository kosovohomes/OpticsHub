'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { EmptyState, SectionTitle } from '@/components/shared/widgets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Package, Plus, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { jod } from '@/lib/format'

type MasterItem = { id: string; nameEn: string; nameAr: string; modelCode: string | null; brandName: string | null; categoryNameEn: string | null; categoryNameAr: string | null; image: string | null }
type ListingItem = {
  id: string; sku: string | null; retailPrice: number; compareAtPrice: number | null; stockQuantity: number
  isActive: boolean; isFeatured: boolean; soldCount: number; viewCount: number
  productMaster: { id: string; nameEn: string; nameAr: string; modelCode: string | null; brandName: string | null; categoryNameEn: string | null; categoryNameAr: string | null; image: string | null }
}

type FormState = {
  id?: string
  masterId: string
  newMasterNameEn: string
  newMasterNameAr: string
  sku: string
  retailPrice: string
  compareAtPrice: string
  stockQuantity: string
  isActive: boolean
  isFeatured: boolean
  shopTitleEn: string
  shopTitleAr: string
}

const emptyForm: FormState = {
  masterId: '', newMasterNameEn: '', newMasterNameAr: '', sku: '',
  retailPrice: '', compareAtPrice: '', stockQuantity: '0',
  isActive: true, isFeatured: false, shopTitleEn: '', shopTitleAr: '',
}

export default function DashboardProductsPage() {
  const { t, locale } = useI18n()
  const listings = useApi<{ items: ListingItem[] }>(() => api('/api/retail-listings'), [])
  const masters = useApi<{ items: MasterItem[] }>(() => api('/api/masters'), [])

  const [form, setForm] = useState<FormState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ListingItem | null>(null)
  const [busy, setBusy] = useState(false)

  const openNew = () => setForm({ ...emptyForm })
  const openEdit = (l: ListingItem) =>
    setForm({
      id: l.id,
      masterId: l.productMaster.id,
      newMasterNameEn: '', newMasterNameAr: '',
      sku: l.sku || '',
      retailPrice: String(l.retailPrice),
      compareAtPrice: l.compareAtPrice ? String(l.compareAtPrice) : '',
      stockQuantity: String(l.stockQuantity),
      isActive: l.isActive,
      isFeatured: l.isFeatured,
      shopTitleEn: '', shopTitleAr: '',
    })

  const save = async () => {
    if (!form) return
    setBusy(true)
    try {
      const payload: Record<string, unknown> = {
        retailPrice: parseFloat(form.retailPrice),
        stockQuantity: parseInt(form.stockQuantity, 10),
        isActive: form.isActive,
        isFeatured: form.isFeatured,
      }
      if (form.sku) payload.sku = form.sku
      if (form.compareAtPrice) payload.compareAtPrice = parseFloat(form.compareAtPrice)
      if (form.masterId) payload.productMasterId = form.masterId
      if (!form.id && (form.newMasterNameEn || form.newMasterNameAr)) {
        payload.newMaster = { nameEn: form.newMasterNameEn || form.newMasterNameAr, nameAr: form.newMasterNameAr || form.newMasterNameEn }
      }
      if (form.shopTitleEn) payload.shopSpecificTitleEn = form.shopTitleEn
      if (form.shopTitleAr) payload.shopSpecificTitleAr = form.shopTitleAr

      if (form.id) {
        await api(`/api/retail-listings/${form.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        toast.success(t('dp.listingUpdated'))
      } else {
        await api('/api/retail-listings', { method: 'POST', body: JSON.stringify(payload) })
        toast.success(t('dp.listingCreated'))
      }
      setForm(null)
      listings.refresh()
    } catch (e) {
      toast.error(t('err.generic') + ` (${(e as Error).message})`)
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      const res = await api<{ deactivated?: boolean; deleted?: boolean }>(`/api/retail-listings/${deleteTarget.id}`, { method: 'DELETE' })
      toast.success(res.deleted ? t('dp.listingDeleted') : t('common.saved'))
      setDeleteTarget(null)
      listings.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const items = listings.data?.items || []

  return (
    <div className="space-y-6">
      <SectionTitle
        action={<Button onClick={openNew} size="sm"><Plus className="me-1.5 h-4 w-4" />{t('dp.newListing')}</Button>}
      >
        {t('dash.products')}
      </SectionTitle>

      {listings.loading && !listings.data ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Package className="h-10 w-10" />}
          title={t('shop.noCatalogue')}
          action={<Button onClick={openNew}><Plus className="me-2 h-4 w-4" />{t('dp.newListing')}</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('dp.productName')}</TableHead>
                <TableHead>{t('common.sku')}</TableHead>
                <TableHead>{t('common.price')}</TableHead>
                <TableHead>{t('common.stock')}</TableHead>
                <TableHead>{t('dp.soldCount')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead className="text-end">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-muted">
                        {l.productMaster.image && (
                           
                          <img src={l.productMaster.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-semibold">{locale === 'ar' ? l.productMaster.nameAr : l.productMaster.nameEn}</p>
                        <p className="text-xs text-muted-foreground">{l.productMaster.brandName}</p>
                      </div>
                      {l.isFeatured && <Badge variant="outline" className="text-[10px]">{t('common.featured')}</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs" dir="ltr">{l.sku || '—'}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">
                    {jod(l.retailPrice)}
                    {l.compareAtPrice && <span className="block text-xs text-muted-foreground line-through">{jod(l.compareAtPrice)}</span>}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <span className={l.stockQuantity <= 3 ? 'font-bold text-amber-600' : ''}>{l.stockQuantity}</span>
                  </TableCell>
                  <TableCell className="tabular-nums">{l.soldCount}</TableCell>
                  <TableCell><Badge variant="outline" className={l.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-stone-200 bg-stone-100 text-stone-500'}>{l.isActive ? t('common.active') : t('common.inactive')}</Badge></TableCell>
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(l)} aria-label={t('common.edit')}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => setDeleteTarget(l)} aria-label={t('common.delete')}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* create / edit dialog */}
      <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto scroll-thin sm:max-w-lg">
          {form && (
            <>
              <DialogHeader><DialogTitle>{form.id ? t('dp.editListing') : t('dp.newListing')}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                {!form.id && (
                  <div>
                    <Label className="text-xs">{t('dp.selectMaster')}</Label>
                    <Select value={form.masterId || 'new'} onValueChange={(v) => setForm({ ...form, masterId: v === 'new' ? '' : v })}>
                      <SelectTrigger className="mt-1 w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="max-h-64">
                        <SelectItem value="new">— {t('dp.orNewMaster')} —</SelectItem>
                        {(masters.data?.items || []).map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {locale === 'ar' ? m.nameAr : m.nameEn} {m.brandName ? `(${m.brandName})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!form.masterId && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <Input placeholder={t('dp.nameEn')} value={form.newMasterNameEn} onChange={(e) => setForm({ ...form, newMasterNameEn: e.target.value })} dir="ltr" />
                        <Input placeholder={t('dp.nameAr')} value={form.newMasterNameAr} onChange={(e) => setForm({ ...form, newMasterNameAr: e.target.value })} />
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">{t('dp.retailPrice')} *</Label>
                    <Input type="number" step="0.001" min="0" value={form.retailPrice} onChange={(e) => setForm({ ...form, retailPrice: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('dp.compareAt')}</Label>
                    <Input type="number" step="0.001" min="0" value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('dp.stockQty')} *</Label>
                    <Input type="number" min="0" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('common.sku')}</Label>
                    <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="mt-1" dir="ltr" />
                  </div>
                </div>

                {!form.id && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input placeholder={t('dp.shopTitleEn')} value={form.shopTitleEn} onChange={(e) => setForm({ ...form, shopTitleEn: e.target.value })} dir="ltr" />
                    <Input placeholder={t('dp.shopTitleAr')} value={form.shopTitleAr} onChange={(e) => setForm({ ...form, shopTitleAr: e.target.value })} />
                  </div>
                )}

                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
                    {t('common.active')}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch checked={form.isFeatured} onCheckedChange={(v) => setForm({ ...form, isFeatured: v })} />
                    {t('common.featured')}
                  </label>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
                <Button onClick={save} disabled={busy || !form.retailPrice || (form.id ? false : !form.masterId && !form.newMasterNameEn && !form.newMasterNameAr)}>
                  {t('common.save')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('common.delete')}</AlertDialogTitle>
            <AlertDialogDescription>{t('common.confirmDelete')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={doDelete} className="bg-red-600 hover:bg-red-700">{t('common.delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
