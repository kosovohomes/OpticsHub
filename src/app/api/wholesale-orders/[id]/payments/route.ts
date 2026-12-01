import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
import { can, type PermissionKey } from '@/lib/permissions'
import { round3 } from '@/lib/orders'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = {
  amount: number
  paymentMethod?: string
  paymentReference?: string
  recordType: 'partial' | 'full' | 'disputed'
  evidenceUrl?: string
  notes?: string
}

/**
 * Offline payment recording (spec §5.3, §5.5):
 * - Either party (buyer / supplier) records an offline payment.
 * - The platform never holds funds; it only tracks the agreed status.
 * - Payment status is independent of fulfillment status.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const order = await db.wholesaleOrder.findUnique({ where: { id } })
    if (!order) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)

    const admin = await isPlatformAdmin()
    let side: 'buyer' | 'supplier' | null = null
    let hasPaymentPermission = false
    if (!admin) {
      const membership = await db.businessMembership.findFirst({
        where: { userId: user.id, isActive: true, businessId: { in: [order.buyerBusinessId, order.supplierBusinessId] } },
      })
      if (!membership) return bad('FORBIDDEN', 403)
      side = membership.businessId === order.buyerBusinessId ? 'buyer' : 'supplier'
      const key: PermissionKey = 'wholesale.payments'
      hasPaymentPermission = can(membership, key)
    }
    if (!admin && !hasPaymentPermission) return bad('FORBIDDEN', 403)
    if (!['partial', 'full', 'disputed'].includes(body.recordType)) return bad('BAD_RECORD_TYPE')
    const amount = round3(Number(body.amount))
    if (body.recordType !== 'disputed' && !(amount > 0)) return bad('BAD_AMOUNT')

    const record = await db.wholesalePaymentRecord.create({
      data: {
        wholesaleOrderId: order.id,
        amount: body.recordType === 'disputed' ? 0 : amount,
        paymentMethod: body.paymentMethod || null,
        paymentReference: body.paymentReference || null,
        status: body.recordType,
        recordedByBusinessId: side === 'buyer' ? order.buyerBusinessId : side === 'supplier' ? order.supplierBusinessId : order.buyerBusinessId,
        recordedByUserId: user.id,
        evidenceUrl: body.evidenceUrl || null,
        notes: body.notes || null,
      },
    })

    // recompute authoritative payment status
    let paymentStatus = order.paymentStatus
    if (body.recordType === 'disputed') {
      paymentStatus = 'disputed'
    } else {
      const records = await db.wholesalePaymentRecord.findMany({ where: { wholesaleOrderId: order.id, status: { in: ['partial', 'full'] } } })
      const fullExists = records.some((r) => r.status === 'full')
      const sum = round3(records.reduce((s, r) => s + r.amount, 0))
      paymentStatus = fullExists || sum >= round3(order.totalAmount) ? 'paid' : 'partially_paid'
    }
    await db.wholesaleOrder.update({ where: { id: order.id }, data: { paymentStatus } })

    await logAudit({
      actorUserId: user.id, actorBusinessId: record.recordedByBusinessId,
      action: 'wholesale_payment.recorded', entityType: 'WholesalePaymentRecord', entityId: record.id,
      newValues: { amount, recordType: body.recordType, paymentStatus }, ipAddress: ipOf(req),
    })
    return ok({ ok: true, paymentStatus })
  })
}
