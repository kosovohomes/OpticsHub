import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/session'
import { AdminShell } from '@/components/admin/shell'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) redirect('/auth/login')
  if (user.platformRole !== 'admin') redirect('/')
  return <AdminShell userName={user.fullName}>{children}</AdminShell>
}
