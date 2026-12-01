import { db } from '@/lib/db'
import { requireMembershipOf } from '@/lib/session'
import { can } from '@/lib/permissions'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

const MAX_DOC_BYTES = 1024 * 1024 // 1 MB
const DOC_TYPES = ['trade_license', 'professional_license', 'tax_card', 'other']

type Body = { documentType: string; fileUrl: string; fileName?: string }

/** Upload a verification document (small files stored as data URLs). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    const { user, membership } = await requireMembershipOf(id)
    if (!can(membership, 'settings.manage')) return bad('FORBIDDEN', 403)
    const body = await readJson<Body>(req)
    if (!DOC_TYPES.includes(body.documentType)) return bad('BAD_DOC_TYPE')
    if (!body.fileUrl || !body.fileUrl.startsWith('data:')) return bad('BAD_FILE')
    if (body.fileUrl.length > (MAX_DOC_BYTES / 3) * 4) return bad('FILE_TOO_LARGE', 413)

    const doc = await db.businessDocument.create({
      data: {
        businessId: id, documentType: body.documentType, fileUrl: body.fileUrl,
        fileName: body.fileName || null, uploadedById: user.id, status: 'pending',
      },
    })
    await db.businessVerificationEvent.create({
      data: { businessId: id, eventType: 'document_submitted', toStatus: 'pending', performedBy: user.id, notes: `Document ${body.documentType} uploaded.` },
    })
    if (membership.business.verificationStatus !== 'rejected') {
      await db.business.update({ where: { id }, data: { verificationStatus: 'pending' } })
    }
    await logAudit({
      actorUserId: user.id, actorBusinessId: id, action: 'verification.document_uploaded',
      entityType: 'BusinessDocument', entityId: doc.id, newValues: { documentType: body.documentType }, ipAddress: ipOf(req),
    })
    return ok({ id: doc.id })
  })
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params
    await requireMembershipOf(id)
    const docs = await db.businessDocument.findMany({ where: { businessId: id }, orderBy: { createdAt: 'desc' } })
    return ok(docs)
  })
}
