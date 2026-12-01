import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
import { WHOLESALE_TRANSITIONS, WHOLESALE_ACTORS, canTransition, timestampFieldForWholesaleStatus } from '@/lib/orders'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = { toStatus: string; notes?: string }

/**
 * Wholesale order status transitions (spec §5.3, §8):
 * - Transitions validated against the state machine.
 * - The actor side (buyer / supplier / admin) is validated per target status.
 * - Every change is recorded in WholesaleOrderStatusHistory.
 * - Rejected / cancelled orders restock reserved inventory.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const order = await db.wholesaleOrder.findUnique({ where: { id } })
    if (!order) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)
    if (!body.toStatus) return bad('MISSING_STATUS')

    const admin = await isPlatformAdmin()
    let side: 'buyer' | 'supplier' | null = null
    if (!admin) {
      const membership = await db.businessMembership.findFirst({
        where: { userId: user.id, isActive: true, businessId: { in: [order.buyerBusinessId, order.supplierBusinessId] } },
      })
      if (!membership) return bad('FORBIDDEN', 403)
      side = membership.businessId === order.buyerBusinessId ? 'buyer' : 'supplier'
    }
    const actorSide: 'buyer' | 'supplier' | 'admin' = admin ? 'admin' : side!

    const allowedActors = WHOLESALE_ACTORS[body.toStatus] || []
    if (!allowedActors.includes(actorSide)) return bad('ACTOR_NOT_ALLOWED', 403)
    if (!canTransition(WHOLESALE_TRANSITIONS, order.status, body.toStatus)) return bad('ILLEGAL_TRANSITION')
    if (body.toStatus === 'rejected' && !body.notes) return bad('REJECTION_REASON_REQUIRED')

    const updated = await db.$transaction(async (tx) => {
      // restock when the order will not be fulfilled
      if (['rejected', 'cancelled'].includes(body.toStatus)) {
        const items = await tx.wholesaleOrderItem.findMany({ where: { wholesaleOrderId: order.id } })
        for (const item of items) {
          await tx.wholesaleOffer.updateMany({
            where: { id: item.wholesaleOfferId, stockQuantity: { not: null } },
            data: { stockQuantity: { increment: item.quantity } },
          })
        }
      }
      return tx.wholesaleOrder.update({
        where: { id },
        data: {
          status: body.toStatus,
          rejectionReason: body.toStatus === 'rejected' ? (body.notes || null) : undefined,
          ...timestampFieldForWholesaleStatus(body.toStatus),
        },
      })
    })

    await db.wholesaleOrderStatusHistory.create({
      data: {
        wholesaleOrderId: order.id, fromStatus: order.status, toStatus: body.toStatus,
        changedById: user.id, notes: body.notes || null,
      },
    })
    await logAudit({
      actorUserId: user.id,
      actorBusinessId: actorSide === 'buyer' ? order.buyerBusinessId : actorSide === 'supplier' ? order.supplierBusinessId : null,
      action: `wholesale_order.${body.toStatus}`, entityType: 'WholesaleOrder', entityId: order.id,
      oldValues: { status: order.status }, newValues: { status: body.toStatus }, ipAddress: ipOf(req),
    })
    return ok({ ok: true, status: updated.status })
  })
}
