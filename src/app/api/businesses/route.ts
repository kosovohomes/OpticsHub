import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/session'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'
import { slugify } from '@/lib/format'

export const dynamic = 'force-dynamic'

type Body = {
  legalNameAr: string
  legalNameEn: string
  tradeNameAr?: string
  tradeNameEn?: string
  descriptionAr?: string
  descriptionEn?: string
  city?: string
  address?: string
  phone?: string
  whatsapp: string
  email: string
  capabilities: string[] // subset of retail_shop | wholesale_supplier
}

export async function POST(req: Request) {
  return handler(async () => {
    const user = await getSessionUser()
    if (!user) return bad('UNAUTHENTICATED', 401)
    const body = await readJson<Body>(req)
    if (!body.legalNameAr || !body.legalNameEn || !body.whatsapp || !body.email) return bad('MISSING_FIELDS')
    const caps = (body.capabilities || []).filter((c) => c === 'retail_shop' || c === 'wholesale_supplier')
    if (caps.length === 0) return bad('MISSING_CAPABILITIES')

    // unique slug generation
    let base = slugify(body.legalNameEn || body.legalNameAr) || 'business'
    let slug = base
    let i = 1
    while (await db.business.findUnique({ where: { slug } })) slug = `${base}-${++i}`

    const business = await db.business.create({
      data: {
        slug,
        legalNameAr: body.legalNameAr.trim(),
        legalNameEn: body.legalNameEn.trim(),
        tradeNameAr: body.tradeNameAr || null,
        tradeNameEn: body.tradeNameEn || null,
        descriptionAr: body.descriptionAr || null,
        descriptionEn: body.descriptionEn || null,
        city: body.city || null,
        address: body.address || null,
        phone: body.phone || null,
        whatsapp: body.whatsapp,
        email: body.email,
        capabilities: { create: caps.map((c) => ({ capability: c })) },
        memberships: { create: { userId: user.id, role: 'owner' } },
      },
      include: { capabilities: true },
    })
    await db.businessVerificationEvent.create({
      data: { businessId: business.id, eventType: 'submitted', toStatus: 'pending', performedBy: user.id, notes: 'Business registered on the platform.' },
    })
    await logAudit({ actorUserId: user.id, actorBusinessId: business.id, action: 'business.created', entityType: 'Business', entityId: business.id, newValues: { slug, capabilities: caps }, ipAddress: ipOf(req) })
    return ok({ id: business.id, slug: business.slug })
  })
}
