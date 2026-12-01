/** Shared helpers for route handlers. */
import { AuthError } from '@/lib/session'

export function ok(data: unknown, status = 200) {
  return Response.json(data as object, { status })
}

export function bad(error: string, status = 400) {
  return Response.json({ error }, { status })
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T
  } catch {
    throw new AuthError('BAD_JSON')
  }
}

/** Wrap a handler: converts AuthError to JSON responses, everything else to 500. */
export function handler(fn: () => Promise<Response>): Promise<Response> {
  return fn().catch((e) => {
    if (e instanceof AuthError) {
      const status = e.code === 'UNAUTHENTICATED' ? 401
        : e.code === 'FORBIDDEN_TENANT' || e.code === 'NO_BUSINESS_CONTEXT' || e.code === 'FORBIDDEN' ? 403
        : 400
      return Response.json({ error: e.code }, { status })
    }
    console.error('[api]', e)
    return Response.json({ error: 'SERVER_ERROR' }, { status: 500 })
  })
}

export function assert(cond: unknown, code: string, status = 400): asserts cond {
  if (!cond) throw Object.assign(new AuthError(code), { status })
}

export function ipOf(req: Request): string | null {
  return req.headers.get('x-forwarded-for') || null
}
