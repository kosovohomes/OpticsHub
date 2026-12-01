import { db } from '@/lib/db'
import { getSessionUser, requireBusinessContext, isPlatformAdmin } from '@/lib/session'
import { can, type PermissionKey } from '@/lib/permissions'
import { RETAIL_TRANSITIONS, canTransition } from '@/lib/orders'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = Partial<{ status: string; paymentStatus: string; trackingNumber: string }>

const RETAIL_STATUSES = Object.keys(RETAIL_TRANSITIONS)

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const order = await db.retailOrder.findUnique({ where: { id } })
    if (!order) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)

    const admin = await isPlatformAdmin()
    let shopPermission = false
    if (!admin) {
      try {
        const ctx = await requireBusinessContext(order.businessId)
        const key: PermissionKey = 'retail.orders'
        shopPermission = can(ctx.membership, key)
      } catch {
        shopPermission = false
      }
    }
    const isCustomer = order.customerId === user.id

    if (!admin && !shopPermission && !isCustomer) return bad('FORBIDDEN', 403)

    const data: Record<string, unknown> = {}
    const now = new Date()

    if (body.status && body.status !== order.status) {
      if (!RETAIL_STATUSES.includes(body.status)) return bad('BAD_STATUS')
      if (!canTransition(RETAIL_TRANSITIONS, order.status, body.status)) return bad('ILLEGAL_TRANSITION')
      // customers may only cancel their own pending order
      if (isCustomer && !shopPermission && !admin) {
        if (body.status !== 'cancelled') return bad('FORBIDDEN', 403)
      }
      data.status = body.status
      if (body.status === 'shipped') data.shippedAt = now
      if (body.status === 'delivered') data.deliveredAt = now
    }

    if (body.paymentStatus) {
      if (!admin && !shopPermission) return bad('FORBIDDEN', 403)
      if (!['pending', 'paid'].includes(body.paymentStatus)) return bad('BAD_PAYMENT_STATUS')
      if (data.status === 'cancelled' && body.paymentStatus === 'paid') return bad('ILLEGAL_TRANSITION')
      data.paymentStatus = body.paymentStatus
    }

    if (typeof body.trackingNumber === 'string') {
      if (!admin && !shopPermission) return bad('FORBIDDEN', 403)
      data.trackingNumber = body.trackingNumber || null
    }

    if (Object.keys(data).length === 0) return bad('NO_CHANGES')
    const updated = await db.retailOrder.update({ where: { id }, data })
    await logAudit({
      actorUserId: user.id, actorBusinessId: shopPermission ? order.businessId : null,
      action: 'retail_order.updated', entityType: 'RetailOrder', entityId: id,
      oldValues: { status: order.status, paymentStatus: order.paymentStatus },
      newValues: data, ipAddress: ipOf(req),
    })
    return ok({ ok: true, status: updated.status, paymentStatus: updated.paymentStatus })
  })
}
