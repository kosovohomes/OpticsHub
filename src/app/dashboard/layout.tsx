import { redirect } from 'next/navigation'
import { getSessionUser, getBusinessContext } from '@/lib/session'
import { can, capabilitiesOf, ROLE_DEFAULTS } from '@/lib/permissions'
import { DashboardShell, type DashBusiness } from '@/components/dashboard/shell'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) redirect('/auth/login')
  const ctx = await getBusinessContext()

  if (!ctx) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
        <div className="max-w-md rounded-2xl border bg-card p-8 text-center">
          <h1 className="text-xl font-bold">OpticsHub — Dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You are not a member of any business yet. Register a business to open your storefront or supplier account.
          </p>
          <a href="/auth/register?tab=business" className="mt-5 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Register a business
          </a>
        </div>
      </div>
    )
  }

  const caps = capabilitiesOf(ctx.business)
  const isSupplier = caps.includes('wholesale_supplier')
  const isRetail = caps.includes('retail_shop')

  const businesses: DashBusiness[] = [
    {
      id: ctx.business.id,
      nameEn: ctx.business.tradeNameEn || ctx.business.legalNameEn,
      nameAr: ctx.business.tradeNameAr || ctx.business.legalNameAr,
      isVerified: ctx.business.isVerified,
      isCurrent: true,
    },
  ]

  const navPermissions = {
    products: can(ctx.membership, 'retail.products'),
    orders: can(ctx.membership, 'retail.orders'),
    shipping: can(ctx.membership, 'retail.shipping'),
    team: can(ctx.membership, 'team.manage'),
    commissions: can(ctx.membership, 'commissions.view'),
    settings: can(ctx.membership, 'settings.manage'),
    wholesaleOffers: isSupplier && can(ctx.membership, 'wholesale.offers'),
    wholesaleOrders: isSupplier && can(ctx.membership, 'wholesale.orders'),
    purchasing: isRetail && can(ctx.membership, 'wholesale.buy'),
  }

  return (
    <DashboardShell
      businesses={businesses}
      businessName={{ en: ctx.business.tradeNameEn || ctx.business.legalNameEn, ar: ctx.business.tradeNameAr || ctx.business.legalNameAr }}
      slug={ctx.business.slug}
      isVerified={ctx.business.isVerified}
      verificationStatus={ctx.business.verificationStatus}
      isRetail={isRetail}
      isSupplier={isSupplier}
      userName={user.fullName}
      permissions={navPermissions}
      defaults={ROLE_DEFAULTS[ctx.membership.role] || []}
      role={ctx.membership.role}
      commissionRate={ctx.business.commissionRate}
      plan={ctx.business.subscriptions[0]?.plan ? (ctx.business.subscriptions[0].plan.nameEn) : null}
    >
      {children}
    </DashboardShell>
  )
}
