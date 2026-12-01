import { db } from '@/lib/db'
import { AUTH_COOKIE, LOCALE_COOKIE, verifyPassword, signJwt, TOKEN_TTL_SEC } from '@/lib/auth'
import { handler, ok, bad, readJson, ipOf } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  return handler(async () => {
    const { email, password } = await readJson<{ email: string; password: string }>(req)
    const user = await db.user.findUnique({ where: { email: (email || '').trim().toLowerCase() } })
    if (!user || !user.isActive || !verifyPassword(password || '', user.passwordHash)) {
      return bad('INVALID_CREDENTIALS', 401)
    }
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    const token = signJwt({ uid: user.id })
    const res = ok({ id: user.id, email: user.email, fullName: user.fullName, platformRole: user.platformRole })
    res.headers.append('set-cookie', `${AUTH_COOKIE}=${token}; HttpOnly; Path=/; Max-Age=${TOKEN_TTL_SEC}; SameSite=Lax`)
    res.headers.append('set-cookie', `${LOCALE_COOKIE}=${user.preferredLanguage}; Path=/; Max-Age=31536000; SameSite=Lax`)
    return res
  })
}
