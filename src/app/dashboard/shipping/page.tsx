'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { EmptyState, SectionTitle } from '@/components/shared/widgets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Pencil, Trash2, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { jod } from '@/lib/format'

type Zone = { id: string; name: string; cities: string[]; price: number; estimatedDaysMin: number | null; estimatedDaysMax: number | null }

export default function DashboardShippingPage() {
  const { t, locale } = useI18n()
  const zones = useApi<{ items: Zone[] }>(() => api('/api/shipping-zones'), [])
  const [form, setForm] = useState<{ id?: string; name: string; cities: string; price: string; daysMin: string; daysMax: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Zone | null>(null)
  const [busy, setBusy] = useState(false)

  const openNew = () => setForm({ name: '', cities: '', price: '', daysMin: '', daysMax: '' })
  const openEdit = (z: Zone) => setForm({
    id: z.id, name: z.name, cities: z.cities.join(', '),
    price: String(z.price),
    daysMin: z.estimatedDaysMin?.toString() || '', daysMax: z.estimatedDaysMax?.toString() || '',
  })

  const save = async () => {
    if (!form) return
    setBusy(true)
    try {
      const body = {
        name: form.name,
        cities: form.cities.split(',').map((c) => c.trim()).filter(Boolean),
        price: parseFloat(form.price) || 0,
        estimatedDaysMin: form.daysMin ? parseInt(form.daysMin, 10) : null,
        estimatedDaysMax: form.daysMax ? parseInt(form.daysMax, 10) : null,
      }
      if (form.id) await api(`/api/shipping-zones/${form.id}`, { method: 'PATCH', body: JSON.stringify(body) })
      else await api('/api/shipping-zones', { method: 'POST', body: JSON.stringify(body) })
      toast.success(t('sh.zoneSaved'))
      setForm(null)
      zones.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await api(`/api/shipping-zones/${deleteTarget.id}`, { method: 'DELETE' })
      toast.success(t('sh.zoneDeleted'))
      setDeleteTarget(null)
      zones.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const items = zones.data?.items || []

  return (
    <div className="space-y-6">
      <SectionTitle action={<Button size="sm" onClick={openNew}><Plus className="me-1.5 h-4 w-4" />{t('sh.newZone')}</Button>}>
        {t('sh.zones')}
      </SectionTitle>

      {zones.loading && !zones.data ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-10 w-10" />}
          title={t('sh.zones')}
          action={<Button onClick={openNew}><Plus className="me-2 h-4 w-4" />{t('sh.newZone')}</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('sh.name')}</TableHead>
                <TableHead>{t('sh.cities')}</TableHead>
                <TableHead>{t('sh.price')}</TableHead>
                <TableHead>{t('sh.estDays')}</TableHead>
                <TableHead className="text-end">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((z) => (
                <TableRow key={z.id}>
                  <TableCell className="font-semibold">{z.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{(z.cities || []).join(' · ')}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">{jod(z.price)}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">{z.estimatedDaysMin ?? '—'}–{z.estimatedDaysMax ?? '—'}</TableCell>
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(z)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => setDeleteTarget(z)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
        <DialogContent className="sm:max-w-md">
          {form && (
            <>
              <DialogHeader><DialogTitle>{form.id ? t('common.edit') : t('sh.newZone')}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs">{t('sh.name')} *</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">{t('sh.cities')} *</Label>
                  <Input value={form.cities} onChange={(e) => setForm({ ...form, cities: e.target.value })} className="mt-1" placeholder={t('sh.citiesHint')} />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs">{t('sh.price')} *</Label>
                    <Input type="number" step="0.001" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('common.from')}</Label>
                    <Input type="number" min="0" value={form.daysMin} onChange={(e) => setForm({ ...form, daysMin: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                  <div>
                    <Label className="text-xs">{t('common.to')}</Label>
                    <Input type="number" min="0" value={form.daysMax} onChange={(e) => setForm({ ...form, daysMax: e.target.value })} className="mt-1 tabular-nums" dir="ltr" />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
                <Button onClick={save} disabled={busy || !form.name || !form.cities}>{t('common.save')}</Button>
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
