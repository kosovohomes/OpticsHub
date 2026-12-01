'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'

export function CommissionDialog({ businessId, current }: { businessId: string; current: number }) {
  const { t } = useI18n()
  const router = useRouter()
  const [rate, setRate] = useState(String(current))
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  const save = async () => {
    setBusy(true)
    try {
      await api(`/api/admin/businesses/${businessId}`, { method: 'PATCH', body: JSON.stringify({ commissionRate: parseFloat(rate) }) })
      toast.success(t('ad.commissionSaved'))
      setOpen(false)
      router.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <DialogWrap open={open} setOpen={setOpen} trigger={t('ad.setCommission')}>
      <div className="space-y-3">
        <Label className="text-xs">{t('ad.setCommission')}</Label>
        <Input type="number" min="0" max="100" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} className="tabular-nums" dir="ltr" />
        <Button className="w-full" onClick={save} disabled={busy}>{t('common.save')}</Button>
      </div>
    </DialogWrap>
  )
}

export function PlanDialog({ businessId, plans, currentPlanId }: { businessId: string; plans: { id: string; code: string; nameEn: string; nameAr: string }[]; currentPlanId: string | null }) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [planId, setPlanId] = useState(currentPlanId || plans[0]?.id || '')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  const save = async () => {
    setBusy(true)
    try {
      await api('/api/admin/plans', { method: 'POST', body: JSON.stringify({ businessId, planId }) })
      toast.success(t('ad.planSaved'))
      setOpen(false)
      router.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <DialogWrap open={open} setOpen={setOpen} trigger={t('ad.assignPlan')}>
      <div className="space-y-3">
        <Label className="text-xs">{t('ad.assignPlan')}</Label>
        <Select value={planId} onValueChange={setPlanId}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {plans.map((p) => <SelectItem key={p.id} value={p.id}>{locale === 'ar' ? p.nameAr : p.nameEn} ({p.code})</SelectItem>)}
          </SelectContent>
        </Select>
        <Button className="w-full" onClick={save} disabled={busy || !planId}>{t('common.save')}</Button>
      </div>
    </DialogWrap>
  )
}

export function VerifyButtons({ businessId, isVerified, status }: { businessId: string; isVerified: boolean; status: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const update = async (body: Record<string, unknown>) => {
    setBusy(true)
    try {
      await api(`/api/admin/businesses/${businessId}`, { method: 'PATCH', body: JSON.stringify(body) })
      router.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === 'pending' && (
        <>
          <Button size="sm" onClick={() => update({ verificationStatus: 'approved' })} disabled={busy}>{t('ad.verifyBusiness')}</Button>
          <Button size="sm" variant="destructive" onClick={() => {
            const notes = window.prompt(t('common.reason'))
            if (notes !== null) update({ verificationStatus: 'rejected', notes })
          }} disabled={busy}>{t('ad.reject')}</Button>
        </>
      )}
      {isVerified && status === 'approved' && (
        <Button size="sm" variant="outline" onClick={() => update({ isVerified: false, verificationStatus: 'pending' })} disabled={busy}>{t('ad.unverifyBusiness')}</Button>
      )}
    </div>
  )
}

export function SuspendButton({ businessId, isActive }: { businessId: string; isActive: boolean }) {
  const { t } = useI18n()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const toggle = async () => {
    setBusy(true)
    try {
      await api(`/api/admin/businesses/${businessId}`, { method: 'PATCH', body: JSON.stringify({ isActive: !isActive }) })
      router.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="sm" variant={isActive ? 'destructive' : 'secondary'} onClick={toggle} disabled={busy}>
      {isActive ? t('ad.suspendBusiness') : t('ad.activateBusiness')}
    </Button>
  )
}

export function DocReviewButtons({ businessId, docId, onDone }: { businessId: string; docId: string; onDone?: () => void }) {
  const { t } = useI18n()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const review = async (status: 'approved' | 'rejected') => {
    setBusy(true)
    try {
      const notes = status === 'rejected' ? window.prompt(t('ad.docNotesPlaceholder')) || undefined : undefined
      await api(`/api/admin/businesses/${businessId}/documents/${docId}`, { method: 'PATCH', body: JSON.stringify({ status, notes }) })
      toast.success(t('common.saved'))
      router.refresh()
      onDone?.()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex gap-1.5">
      <Button size="sm" variant="outline" onClick={() => review('approved')} disabled={busy}>{t('ad.approveDoc')}</Button>
      <Button size="sm" variant="outline" className="text-red-600" onClick={() => review('rejected')} disabled={busy}>{t('ad.rejectDoc')}</Button>
    </div>
  )
}

export function ReviewApproveButton({ reviewId }: { reviewId: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const approve = async () => {
    setBusy(true)
    try {
      await api('/api/admin/reviews', { method: 'POST', body: JSON.stringify({ reviewId, approve: true }) })
      toast.success(t('ad.reviewApproved'))
      router.refresh()
    } catch {
      toast.error(t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="sm" onClick={approve} disabled={busy}>{t('ad.approve')}</Button>
  )
}


function DialogWrap({ open, setOpen, trigger, children }: { open: boolean; setOpen: (v: boolean) => void; trigger: string; children: React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">{trigger}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader><DialogTitle className="text-sm">{trigger}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
