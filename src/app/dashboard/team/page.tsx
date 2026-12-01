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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { dateStr } from '@/lib/format'

type Member = {
  id: string
  role: string
  isActive: boolean
  joinedAt: string
  permissions: Record<string, boolean>
  defaults: string[]
  user: { id: string; email: string; fullName: string; lastLoginAt: string | null }
}

const PERM_LABELS: { key: string; labelKey: 'tm.permRetailProducts' | 'tm.permRetailOrders' | 'tm.permRetailShipping' | 'tm.permWholesaleBuy' | 'tm.permWholesaleOffers' | 'tm.permWholesaleOrders' | 'tm.permWholesalePayments' | 'tm.permCommissions' | 'tm.permSettings' | 'tm.permTeam' }[] = [
  { key: 'retail.products', labelKey: 'tm.permRetailProducts' },
  { key: 'retail.orders', labelKey: 'tm.permRetailOrders' },
  { key: 'retail.shipping', labelKey: 'tm.permRetailShipping' },
  { key: 'wholesale.buy', labelKey: 'tm.permWholesaleBuy' },
  { key: 'wholesale.offers', labelKey: 'tm.permWholesaleOffers' },
  { key: 'wholesale.orders', labelKey: 'tm.permWholesaleOrders' },
  { key: 'wholesale.payments', labelKey: 'tm.permWholesalePayments' },
  { key: 'commissions.view', labelKey: 'tm.permCommissions' },
  { key: 'settings.manage', labelKey: 'tm.permSettings' },
  { key: 'team.manage', labelKey: 'tm.permTeam' },
]

export default function DashboardTeamPage() {
  const { t } = useI18n()
  const members = useApi<Member[]>(
    async () => {
      const me = await api<{ businesses: { id: string }[] }>('/api/auth/me')
      const businessId = me.businesses?.[0]?.id
      if (!businessId) return []
      return api<Member[]>(`/api/businesses/${businessId}/members`)
    },
    []
  )
  const [inviteOpen, setInviteOpen] = useState(false)
  const [invite, setInvite] = useState({ email: '', role: 'staff', perms: {} as Record<string, boolean> })
  const [busy, setBusy] = useState(false)

  const refresh = members.refresh

  const saveMember = async (m: Member, patch: Record<string, unknown>) => {
    const businessId = await currentBusinessId()
    try {
      await api(`/api/businesses/${businessId}/members/${m.id}`, { method: 'PATCH', body: JSON.stringify(patch) })
      toast.success(t('tm.memberUpdated'))
      refresh()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const removeMember = async (m: Member) => {
    const businessId = await currentBusinessId()
    try {
      await api(`/api/businesses/${businessId}/members/${m.id}`, { method: 'DELETE' })
      toast.success(t('tm.memberRemoved'))
      refresh()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const submitInvite = async () => {
    setBusy(true)
    try {
      const businessId = await currentBusinessId()
      await api(`/api/businesses/${businessId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: invite.email, role: invite.role, permissions: Object.keys(invite.perms).filter((k) => invite.perms[k]) }),
      })
      toast.success(t('tm.memberAdded'))
      setInviteOpen(false)
      setInvite({ email: '', role: 'staff', perms: {} })
      refresh()
    } catch (e) {
      const code = (e as Error).message
      toast.error(code === 'USER_NOT_FOUND' ? t('tm.userNotFound') : code === 'ALREADY_MEMBER' ? t('tm.alreadyMember') : t('err.generic'))
    } finally {
      setBusy(false)
    }
  }

  const items = members.data || []

  return (
    <div className="space-y-6">
      <SectionTitle action={<Button size="sm" onClick={() => setInviteOpen(true)}><Plus className="me-1.5 h-4 w-4" />{t('tm.invite')}</Button>}>
        {t('tm.members')}
      </SectionTitle>
      <p className="text-xs text-muted-foreground">{t('tm.permNote')}</p>

      {members.loading && !members.data ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      ) : items.length === 0 ? (
        <EmptyState icon={<Users className="h-10 w-10" />} title={t('tm.members')} />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('common.name')}</TableHead>
                <TableHead>{t('tm.role')}</TableHead>
                <TableHead>{t('tm.permissions')}</TableHead>
                <TableHead>{t('tm.joined')}</TableHead>
                <TableHead className="text-end">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <p className="text-sm font-semibold">{m.user.fullName}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">{m.user.email}</p>
                  </TableCell>
                  <TableCell>
                    <Select value={m.role} onValueChange={(v) => saveMember(m, { role: v })}>
                      <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="owner">{t('tm.roleOwner')}</SelectItem>
                        <SelectItem value="manager">{t('tm.roleManager')}</SelectItem>
                        <SelectItem value="staff">{t('tm.roleStaff')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <div className="flex max-w-md flex-wrap gap-1.5">
                      {m.role === 'owner' ? (
                        <Badge variant="outline" className="text-[10px]">{t('tm.ownerNote')}</Badge>
                      ) : (
                        PERM_LABELS.filter((p) => m.defaults.includes(p.key) || m.permissions?.[p.key]).map((p) => (
                          <Badge key={p.key} variant="outline" className="text-[10px]">{t(p.labelKey)}</Badge>
                        ))
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{dateStr(m.joinedAt)}</TableCell>
                  <TableCell className="text-end">
                    {m.role !== 'owner' && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => saveMember(m, { isActive: !m.isActive })}
                        >
                          {m.isActive ? '●' : '○'}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => removeMember(m)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto scroll-thin">
          <DialogHeader><DialogTitle>{t('tm.invite')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">{t('tm.inviteEmail')} *</Label>
              <Input value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} className="mt-1" dir="ltr" />
            </div>
            <div>
              <Label className="text-xs">{t('tm.role')}</Label>
              <Select value={invite.role} onValueChange={(v) => setInvite({ ...invite, role: v })}>
                <SelectTrigger className="mt-1 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">{t('tm.roleOwner')}</SelectItem>
                  <SelectItem value="manager">{t('tm.roleManager')}</SelectItem>
                  <SelectItem value="staff">{t('tm.roleStaff')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {invite.role !== 'owner' && (
              <div>
                <Label className="text-xs">{t('tm.permissions')}</Label>
                <div className="mt-2 space-y-2">
                  {PERM_LABELS.map((p) => (
                    <label key={p.key} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                      {t(p.labelKey)}
                      <Switch
                        checked={invite.perms[p.key] === true}
                        onCheckedChange={(v) => setInvite({ ...invite, perms: { ...invite.perms, [p.key]: v } })}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={submitInvite} disabled={busy || !invite.email}>{t('tm.invite')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// the members API is business-scoped — resolve the active business id via /api/auth/me
async function currentBusinessId(): Promise<string> {
  const me = await api<{ businesses: { id: string }[] }>('/api/auth/me')
  const id = me.businesses?.[0]?.id
  if (!id) throw new Error('NO_BUSINESS')
  return id
}
