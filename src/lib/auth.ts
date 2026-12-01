/**
 * OpticsHub Jordan — Auth primitives
 * Custom JWT (HS256) + scrypt password hashing. Zero external dependencies.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto'

const SECRET = process.env.AUTH_SECRET || 'opticshub-jordan-dev-secret-change-me'
export const AUTH_COOKIE = 'ohj_token'
export const ACTIVE_BIZ_COOKIE = 'ohj_biz'
export const LOCALE_COOKIE = 'ohj_locale'
export const TOKEN_TTL_SEC = 7 * 24 * 3600

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(':')) return false
  const [salt, hash] = stored.split(':')
  const test = scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return expected.length === test.length && timingSafeEqual(expected, test)
}

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url')
}

export function signJwt(payload: Record<string, unknown>, ttlSec: number = TOKEN_TTL_SEC): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const now = Math.floor(Date.now() / 1000)
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + ttlSec }))
  const sig = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${sig}`
}

export function verifyJwt(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [header, body, sig] = parts
    const expected = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (typeof payload.exp === 'number' && payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}

export function generateOrderNumber(prefix: 'R' | 'W'): string {
  const rand = randomBytes(4).toString('hex').toUpperCase()
  const ts = Date.now().toString(36).toUpperCase()
  return `OHJ-${prefix}-${ts}-${rand}`
}
