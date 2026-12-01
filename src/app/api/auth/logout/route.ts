import { AUTH_COOKIE } from '@/lib/auth'
import { handler, ok } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

export async function POST() {
  return handler(async () => {
    const res = ok({ ok: true })
    res.headers.append('set-cookie', `${AUTH_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`)
    return res
  })
}
