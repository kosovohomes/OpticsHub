import { db } from '@/lib/db'
import { AUTH_COOKIE, LOCALE_COOKIE, hashPassword, signJwt, TOKEN_TTL_SEC } from '@/lib/auth'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

type Body = {
  email: string
  password: string
  fullName: string
  phone?: string
  preferredLanguage?: 'ar' | 'en'
}

export async function POST(req: Request) {
  return handler(async () => {
    const body = await readJson<Body>(req)
    const email = (body.email || '').trim().toLowerCase()
    if (!email || !body.password || !body.fullName) return bad('MISSING_FIELDS')
    if (body.password.length < 8) return bad('WEAK_PASSWORD')
    const existing = await db.user.findUnique({ where: { email } })
    if (existing) return bad('EMAIL_EXISTS', 409)
    const user = await db.user.create({
      data: {
        email,
        passwordHash: hashPassword(body.password),
        fullName: body.fullName.trim(),
        phone: body.phone || null,
        preferredLanguage: body.preferredLanguage === 'en' ? 'en' : 'ar',
        lastLoginAt: new Date(),
      },
    })
    await logAudit({ actorUserId: user.id, action: 'user.registered', entityType: 'User', entityId: user.id, ipAddress: ipOf(req) })
    const token = signJwt({ uid: user.id })
    const res = ok({ id: user.id, email: user.email, fullName: user.fullName })
    res.headers.append('set-cookie', `${AUTH_COOKIE}=${token}; HttpOnly; Path=/; Max-Age=${TOKEN_TTL_SEC}; SameSite=Lax`)
    res.headers.append('set-cookie', `${LOCALE_COOKIE}=${user.preferredLanguage}; Path=/; Max-Age=31536000; SameSite=Lax`)
    return res
  })
}
