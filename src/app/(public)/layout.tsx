import { getI18n } from '@/lib/i18n'
import { getSessionUser, getBusinessContext } from '@/lib/session'
import { capabilitiesOf } from '@/lib/permissions'
import { SiteHeader } from '@/components/shared/site-header'
import { SiteFooter } from '@/components/shared/site-footer'

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [{ t }, user, ctx] = await Promise.all([getI18n(), getSessionUser(), getBusinessContext()])
  void t
  return (
    <>
      <SiteHeader
        user={user ? { id: user.id, fullName: user.fullName, email: user.email, platformRole: user.platformRole } : null}
        business={
          ctx
            ? {
                id: ctx.business.id,
                nameEn: ctx.business.tradeNameEn || ctx.business.legalNameEn,
                nameAr: ctx.business.tradeNameAr || ctx.business.legalNameAr,
                isVerified: ctx.business.isVerified,
                capabilities: capabilitiesOf(ctx.business),
              }
            : null
        }
      />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  )
}
