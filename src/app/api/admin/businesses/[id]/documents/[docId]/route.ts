import { db } from '@/lib/db'
import { getSessionUser, isPlatformAdmin } from '@/lib/session'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = { status: 'approved' | 'rejected'; notes?: string }

/** Review a business document (admin). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; docId: string }> }) {
  return handler(async () => {
    const { id, docId } = await params
    if (!(await isPlatformAdmin())) return bad('FORBIDDEN', 403)
    const user = await getSessionUser()
    const doc = await db.businessDocument.findUnique({ where: { id: docId } })
    if (!doc || doc.businessId !== id) return bad('NOT_FOUND', 404)
    const body = await readJson<Body>(req)
    if (!['approved', 'rejected'].includes(body.status)) return bad('BAD_STATUS')
    await db.businessDocument.update({
      where: { id: docId },
      data: { status: body.status, reviewedById: user?.id, reviewedAt: new Date(), notes: body.notes || null },
    })
    await db.businessVerificationEvent.create({
      data: {
        businessId: id, eventType: `document_${body.status}`, toStatus: doc.status,
        performedBy: user?.id, notes: `${doc.documentType}: ${body.status}${body.notes ? ' — ' + body.notes : ''}`,
      },
    })
    await logAudit({
      actorUserId: user?.id, action: 'verification.document_reviewed', entityType: 'BusinessDocument', entityId: docId,
      oldValues: { status: doc.status }, newValues: { status: body.status }, ipAddress: ipOf(req),
    })
    return ok({ ok: true })
  })
}
