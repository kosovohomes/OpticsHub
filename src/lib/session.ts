/**
 * OpticsHub Jordan — Server-side session & tenant context resolution.
 *
 * TENANT ISOLATION RULES (spec §6):
 * - The active business context is ALWAYS resolved from the authenticated
 *   user's memberships. The client-supplied business cookie is only a
 *   preference hint — it is validated against memberships server-side.
 * - Never trust a client-supplied businessId for any write operation.
 */
import { cookies } from 'next/headers'
import { db } from '@/lib/db'
import { AUTH_COOKIE, ACTIVE_BIZ_COOKIE, verifyJwt } from '@/lib/auth'
import type { Prisma } from '@prisma/client'

export type SessionUser = {
  id: string
  email: string
  fullName: string
  phone: string | null
  preferredLanguage: string
  platformRole: string
}

export type BusinessContext = {
  business: Prisma.BusinessGetPayload<{ include: { capabilities: true; subscriptions: { include: { plan: true } } } }>
  membership: Prisma.BusinessMembershipGetPayload<object>
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies()
  const token = store.get(AUTH_COOKIE)?.value
  if (!token) return null
  const payload = verifyJwt(token)
  if (!payload || typeof payload.uid !== 'string') return null
  const user = await db.user.findUnique({
    where: { id: payload.uid },
    select: {
      id: true, email: true, fullName: true, phone: true,
      preferredLanguage: true, platformRole: true, isActive: true,
    },
  })
  if (!user || !user.isActive) return null
  return user
}

export async function isPlatformAdmin(): Promise<boolean> {
  const user = await getSessionUser()
  return !!user && user.platformRole === 'admin'
}

/**
 * Resolve the active business for the current user.
 * Validated against memberships — the cookie is only a hint.
 */
export async function getBusinessContext(preferredBusinessId?: string): Promise<BusinessContext | null> {
  const user = await getSessionUser()
  if (!user) return null
  const store = await cookies()
  const hint = preferredBusinessId || store.get(ACTIVE_BIZ_COOKIE)?.value
  const memberships = await db.businessMembership.findMany({
    where: { userId: user.id, isActive: true },
    include: {
      business: {
        include: {
          capabilities: true,
          subscriptions: { include: { plan: true }, where: { status: 'active' }, orderBy: { startsAt: 'desc' }, take: 1 },
        },
      },
    },
    orderBy: { joinedAt: 'asc' },
  })
  if (memberships.length === 0) return null
  const membership = hint ? memberships.find((m) => m.businessId === hint) : memberships[0]
  if (!membership) return null
  return { business: membership.business, membership }
}

export async function requireBusinessContext(preferredBusinessId?: string): Promise<BusinessContext> {
  const ctx = await getBusinessContext(preferredBusinessId)
  if (!ctx) throw new AuthError('NO_BUSINESS_CONTEXT')
  return ctx
}

/**
 * Assert the user belongs to the given business (any active membership).
 */
export async function requireMembershipOf(businessId: string) {
  const user = await getSessionUser()
  if (!user) throw new AuthError('UNAUTHENTICATED')
  const membership = await db.businessMembership.findFirst({
    where: { userId: user.id, businessId, isActive: true },
    include: { business: true },
  })
  if (!membership) throw new AuthError('FORBIDDEN_TENANT')
  return { user, membership }
}

export class AuthError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export function authErrorResponse(e: unknown): Response | null {
  if (e instanceof AuthError) {
    const status = e.code === 'UNAUTHENTICATED' ? 401 : e.code === 'FORBIDDEN_TENANT' || e.code === 'NO_BUSINESS_CONTEXT' ? 403 : 400
    return Response.json({ error: e.code }, { status })
  }
  return null
}
