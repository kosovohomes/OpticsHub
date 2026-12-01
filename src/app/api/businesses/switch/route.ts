import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/session'
import { ACTIVE_BIZ_COOKIE } from '@/lib/auth'
import { handler, ok, bad, readJson } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** Set the active-business cookie. Validated against memberships server-side. */
export async function POST(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const { businessId } = await readJson<{ businessId: string }>(req)
    const membership = await db.businessMembership.findFirst({
      where: { userId: user.id, businessId, isActive: true },
    })
    if (!membership) return bad('FORBIDDEN_TENANT', 403)
    const res = ok({ ok: true, businessId })
    res.headers.append('set-cookie', `${ACTIVE_BIZ_COOKIE}=${businessId}; Path=/; Max-Age=31536000; SameSite=Lax`)
    return res
  })
}
