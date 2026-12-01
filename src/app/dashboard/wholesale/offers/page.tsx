'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { EmptyState, SectionTitle } from '@/components/shared/widgets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Pencil, Trash2, Boxes, PlusCircle, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { jod } from '@/lib/format'

type MasterItem = { id: string; nameEn: string; nameAr: string; brandName: string | null; image: string | null }
type Tier = { minQuantity: number; maxQuantity: number | null; unitPrice: number }
type Offer = {
  id: string; sku: string | null; basePrice: number; moq: number; increment: number; stock: number | null
  isActive: boolean; tiers: Tier[]
  product: { nameEn: string; nameAr: string; brand: string | null; image: string | null }
}

type FormState = {
  id?: string
  masterId: string
  sku: string
  basePrice: string
  moq: string
  increment: string
  stock: string
  isActive: boolean
  tiers: Tier[]
}

export default function DashboardOffersPage() {
  const { t, locale } = useI18n()
  const offers = useApi<{ items: Offer[] }>(() => api('/api/wholesale-offers?mine=1'), [])
  const masters = useApi<{ items: MasterItem[] }>(() => api('/api/masters'), [])

  const [form, setForm] = useState<FormState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Offer | null>(null)
  const [busy, setBusy] = useState(false)

  // offers API returns gated items for suppliers too (their own offers included since they are verified)
  const items = (offers.data?.items || []).filter(() => true)

  const openNew = () =>
    setForm({ masterId: '', sku: '', basePrice: '', moq: '12', increment: '6', stock: '', isActive: true, tiers: [{ minQuantity: 12, maxQuantity: 47, unitPrice: 0 }] })
  const openEdit = (o: Offer) =>
    setForm({
      id: o.id, masterId: '', sku: o.sku || '', basePrice: String(o.basePrice), moq: String(o.moq),
      increment: String(o.increment), stock: o.stock === null ? '' : String(o.stock),
      isActive: o.isActive, tiers: o.tiers.map((x) => ({ ...x })),
    })

  const addTier = () => {
    if (!form) return
    const last = form.tiers[form.tiers.length - 1]
    const nextMin = (last?.maxQuantity ?? last?.minQuantity ?? form.moq) + 1
    setForm({ ...form, tiers: [...form.tiers, { minQuantity: Math.max(nextMin, 1), maxQuantity: null, unitPrice: 0 }] })
  }

  const save = async () => {
    if (!form) return
    setBusy(true)
    try {
      const tiers = form.tiers.map((tr, i) => ({
        minQuantity: tr.minQuantity,
        maxQuantity: tr.maxQuantity,
        unitPrice: parseFloat(String(tr.unitPrice)) || 0,
      }))
      const body: Record<string, unknown> = {
        baseWholesalePrice: parseFloat(form.basePrice),
        minOrderQuantity: parseInt(form.moq, 10),
        quantityIncrement: parseInt(form.increment, 10) || 1,
        stockQuantity: form.stock === '' ? null : parseInt(form.stock, 10),
        isActive: form.isActive,
        tiers,
      }
      if (form.sku) body.sku = form.sku
      if (form.id) {
        await api(`/api/wholesale-offers/${form.id}`, { method: 'PATCH', body: JSON.stringify(body) })
        toast.success(t('so.offerSaved'))
      } else {
        body.productMasterId = form.masterId
        await api('/api/wholesale-offers', { method: 'POST', body: JSON.stringify(body) })
        toast.success(t('so.offerSaved'))
      }
      setForm(null)
      offers.refresh()
    } catch (e) {
      const code = (e as Error).message
      toast.error(code.includes('Tier') || code === 'TIERS_REQUIRED' ? t('so.tierOverlap') : t('err.generic') + ` (${code})`)
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await api(`/api/wholesale-offers/${deleteTarget.id}`, { method: 'DELETE' })
      toast.success(t('so.offerDeleted'))
      setDeleteTarget(null)
      offers.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <SectionTitle action={<Button size="sm" onClick={openNew}><Plus className="me-1.5 h-4 w-4" />{t('so.newOffer')}</Button>}>
        {t('dash.wholesaleOffers')}
      </SectionTitle>
      <p className="text-xs text-muted-foreground">{t('so.tierHint')}</p>

      {offers.loading && !offers.data ? (
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-10 w-10" />}
          title={t('so.offersGateNote')}
          action={<Button onClick={openNew}><Plus className="me-2 h-4 w-4" />{t('so.newOffer')}</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('dp.productName')}</TableHead>
                <TableHead>{t('so.basePrice')}</TableHead>
                <TableHead>{t('ws.moq')}</TableHead>
                <TableHead>{t('so.tiers')}</TableHead>
                <TableHead>{t('common.stock')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead className="text-end">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-muted">
                        {o.product.image && (
                           
                          <img src={o.product.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-semibold">{locale === 'ar' ? o.product.nameAr : o.product.nameEn}</p>
                        <p className="text-xs text-muted-foreground">{o.product.brand}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums" dir="ltr">{jod(o.basePrice)}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">{o.moq}{o.increment > 1 ? ` (+${o.increment})` : ''}</TableCell>
                  <TableCell>
                    <div className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                      {o.tiers.map((tr, i) => (
                        <span key={i}>{i > 0 && ' · '}{tr.minQuantity}{tr.maxQuantity ? `–${tr.maxQuantity}` : '+'}: {tr.unitPrice.toFixed(3)}</span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">{o.stock === null ? '—' : o.stock}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={o.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-stone-200 bg-stone-100 text-stone-500'}>
                      {o.isActive ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(o)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => setDeleteTarget(o)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto scroll-thin sm:max-w-xl">
          {form && (
            <>
              <DialogHeader><DialogTitle>{form.id ? t('so.editOffer') : t('so.newOffer')}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                {!form.id && (
                  <div>
                    <Label className="text-xs">{t('dp.selectMaster')} *</Label>
                    <Select value={form.masterId} onValueChange={(v) => setForm({ ...form, masterId: v })}>
                      <SelectTrigger className="mt-1 w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="max-h-64">
                        {(masters.data?.items || []).map((m) => (
                          <SelectItem key={m.id} value={m.id}>{locale === 'ar' ? m.nameAr : m.nameEn} {m.brandName ? `(${m.brandName})` : ''}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <Label className="text-xs">{t('so.basePrice')} *</Label>
                    <Input type="number" step="0.001" min="0" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('so.moq')} *</Label>
                    <Input type="number" min="1" value={form.moq} onChange={(e) => setForm({ ...form, moq: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('so.increment')}</Label>
                    <Input type="number" min="1" value={form.increment} onChange={(e) => setForm({ ...form, increment: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('so.stock')}</Label>
                    <Input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <Label className="text-xs">{t('so.tiers')} *</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addTier}><PlusCircle className="me-1 h-3.5 w-3.5" />{t('so.addTier')}</Button>
                  </div>
                  <div className="space-y-2">
                    {form.tiers.map((tr, i) => (
                      <div key={i} className="flex items-center gap-2 rounded-lg border bg-muted/30 p-2">
                        <Input
                          type="number" min={1} placeholder={t('so.tierMin')}
                          value={tr.minQuantity}
                          onChange={(e) => {
                            const tiers = [...form.tiers]
                            tiers[i] = { ...tr, minQuantity: parseInt(e.target.value, 10) || 0 }
                            setForm({ ...form, tiers })
                          }}
                          className="tabular-nums" dir="ltr"
                        />
                        <Input
                          type="number" min={1} placeholder={t('so.tierMax')}
                          value={tr.maxQuantity ?? ''}
                          onChange={(e) => {
                            const tiers = [...form.tiers]
                            const v = e.target.value
                            tiers[i] = { ...tr, maxQuantity: v === '' ? null : parseInt(v, 10) }
                            setForm({ ...form, tiers })
                          }}
                          className="tabular-nums" dir="ltr"
                        />
                        <Input
                          type="number" step="0.001" min="0" placeholder={t('so.tierPrice')}
                          value={tr.unitPrice || ''}
                          onChange={(e) => {
                            const tiers = [...form.tiers]
                            tiers[i] = { ...tr, unitPrice: parseFloat(e.target.value) || 0 }
                            setForm({ ...form, tiers })
                          }}
                          className="tabular-nums" dir="ltr"
                        />
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-red-500"
                          onClick={() => setForm({ ...form, tiers: form.tiers.filter((_, x) => x !== i) })}>
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
                  {t('common.active')}
                </label>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
                <Button onClick={save} disabled={busy || !form.basePrice || (form.id ? false : !form.masterId)}>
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
