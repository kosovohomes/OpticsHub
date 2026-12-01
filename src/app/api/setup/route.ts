/**
 * OpticsHub Jordan — /api/setup bootstrap endpoint.
 *
 * GET  → status probe (reachable / initialized / provider / counts)
 * POST → initialize a FRESH database: create the full schema (and optional
 *        demo data). Refuses with 409 once the database is initialized —
 *        this endpoint never mutates an existing database.
 *
 * Intended for one-time setup right after deploying (e.g. Vercel) with a
 * new hosted PostgreSQL database. Protect the route or remove it after
 * initialization if you prefer belt-and-braces.
 */
import { NextResponse } from 'next/server'
import { getSetupStatus, initializeDatabase } from '@/lib/setup'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const status = await getSetupStatus()
  return NextResponse.json(status)
}

export async function POST(req: Request) {
  const status = await getSetupStatus()

  if (!status.reachable) {
    return NextResponse.json({ error: 'db_unreachable', message: status.message }, { status: 503 })
  }
  if (status.initialized) {
    return NextResponse.json(
      { error: 'already_initialized', message: 'The database already has data — nothing to do.', counts: status.counts },
      { status: 409 },
    )
  }

  let demoData = true
  try {
    const body = (await req.json()) as { demoData?: boolean } | null
    if (body && typeof body.demoData === 'boolean') demoData = body.demoData
  } catch {
    // empty body → defaults
  }

  try {
    const result = await initializeDatabase({ demoData })
    return NextResponse.json(result)
  } catch (e) {
    const err = e as { message?: string }
    return NextResponse.json(
      { error: 'setup_failed', message: (err?.message || String(e)).slice(0, 500) },
      { status: 500 },
    )
  }
}
