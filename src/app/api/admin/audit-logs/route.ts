import { db } from '@/lib/db'
import { isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** Audit logs (admin, spec §5.6). */
export async function GET(req: Request) {
  return handler(async () => {
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const q = new URL(req.url).searchParams
    const limit = Math.min(200, parseInt(q.get('limit') || '100', 10) || 100)
    const action = q.get('action') || undefined
    const logs = await db.auditLog.findMany({
      where: action ? { action: { contains: action } } : {},
      include: {
        actorUser: { select: { fullName: true, email: true } },
        actorBusiness: { select: { legalNameEn: true, legalNameAr: true, tradeNameEn: true, tradeNameAr: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
    return ok({ items: logs })
  })
}
