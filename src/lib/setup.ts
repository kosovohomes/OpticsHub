/**
 * OpticsHub Jordan — database bootstrap helpers.
 *
 * Powers /setup and /api/setup: after deploying to a host like Vercel with
 * a fresh (empty) hosted PostgreSQL database, a browser visit can create
 * the full schema and optional demo data — no CLI access required.
 *
 * Safety: initialization only runs while the database is EMPTY (the probe
 * fails because core tables are missing). Once initialized, the endpoint
 * refuses (409) — it never mutates an existing database. DATABASE_URL and
 * seeding come from server-side env, never from the request.
 */
import { db } from '@/lib/db'
import { POSTGRES_DDL, SQLITE_DDL } from '@/lib/db-ddl'
import { seedDemoData } from '../../prisma/seed'

export type SetupProvider = 'sqlite' | 'postgresql'

export type SetupStatus = {
  reachable: boolean
  initialized: boolean
  provider: SetupProvider
  counts?: Record<string, number>
  message?: string
}

/**
 * The DDL to execute must match the DATABASE_URL protocol (which also
 * matches the generated Prisma client provider at build time).
 */
export function getProvider(): SetupProvider {
  const url = (process.env.DATABASE_URL || '').trim()
  return url.startsWith('file:') ? 'sqlite' : 'postgresql'
}

/** Split a prisma migrate-diff script into individual statements. The
 * generated scripts are plain DDL — no semicolons inside literals. */
export function splitSqlScript(script: string): string[] {
  return script
    .replace(/\r\n/g, '\n')
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

function isTableMissingError(e: unknown): boolean {
  const err = e as { code?: string; message?: string }
  if (err?.code === 'P2021' || err?.code === 'P2022') return true // table/column does not exist
  return /does not exist|no such table/i.test(err?.message || '')
}

export async function getSetupStatus(): Promise<SetupStatus> {
  const provider = getProvider()
  try {
    const users = await db.user.count()
    const businesses = await db.business.count()
    return { reachable: true, initialized: true, provider, counts: { users, businesses } }
  } catch (e) {
    if (isTableMissingError(e)) {
      return { reachable: true, initialized: false, provider }
    }
    const err = e as { code?: string; message?: string }
    if (err?.code === 'P1001') {
      return {
        reachable: false,
        initialized: false,
        provider,
        message: 'Cannot reach the database. Check DATABASE_URL (host, credentials, sslmode) in your hosting environment.',
      }
    }
    return {
      reachable: true,
      initialized: false,
      provider,
      message: `Unexpected probe error: ${(err?.message || String(e)).slice(0, 300)}`,
    }
  }
}

export type InitializeResult = { ok: true; provider: SetupProvider; counts: Record<string, number> }

export async function initializeDatabase(opts: { demoData: boolean }): Promise<InitializeResult> {
  // Refuse to touch anything that already looks initialized.
  const status = await getSetupStatus()
  if (!status.reachable) throw new Error(status.message || 'Database unreachable')
  if (status.initialized) throw new Error('Database is already initialized')

  const provider = getProvider()
  const ddl = provider === 'sqlite' ? SQLITE_DDL : POSTGRES_DDL
  const statements = splitSqlScript(ddl)

  for (let i = 0; i < statements.length; i++) {
    await db.$executeRawUnsafe(statements[i])
  }

  if (opts.demoData) {
    await seedDemoData(db)
  }

  const counts = {
    users: await db.user.count(),
    businesses: await db.business.count(),
    products: await db.productMaster.count(),
    retailListings: await db.retailListing.count(),
    wholesaleOffers: await db.wholesaleOffer.count(),
  }
  return { ok: true, provider, counts }
}
