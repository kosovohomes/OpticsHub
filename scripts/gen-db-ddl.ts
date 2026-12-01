/**
 * OpticsHub Jordan — generate src/lib/db-ddl.ts
 *
 * Produces the raw schema DDL for both providers (PostgreSQL + SQLite) as
 * importable TypeScript string constants, via `prisma migrate diff
 * --from-empty`. The /setup bootstrap route executes these statements at
 * runtime so a fresh hosted database can be initialized from the browser
 * without CLI access (e.g. on Vercel).
 *
 * Re-run after any schema change:  bun scripts/gen-db-ddl.ts
 */
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

function main() {
  const schema = readFileSync('prisma/schema.prisma', 'utf8')
  if (!/provider\s*=\s*"sqlite"/.test(schema)) {
    console.error('prisma/schema.prisma is not in its canonical sqlite form — restore it first (bun run db:use:sqlite).')
    process.exit(1)
  }

  const pgSchemaPath = '/tmp/ohj-schema-postgres.prisma'
  writeFileSync(pgSchemaPath, schema.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"'))

  const pgDdl = execSync(`bunx prisma migrate diff --from-empty --to-schema-datamodel ${pgSchemaPath} --script`, { encoding: 'utf8' })
  const slDdl = execSync('bunx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script', { encoding: 'utf8' })

  const ts = `/**
 * OpticsHub Jordan — generated database DDL (DO NOT EDIT BY HAND).
 * Regenerate with: bun scripts/gen-db-ddl.ts
 *
 * Executed statement-by-statement by the /setup bootstrap route
 * (see src/lib/setup.ts) to initialize a fresh hosted database.
 */

export const POSTGRES_DDL = ${JSON.stringify(pgDdl)}

export const SQLITE_DDL = ${JSON.stringify(slDdl)}
`
  writeFileSync('src/lib/db-ddl.ts', ts)
  console.log(`src/lib/db-ddl.ts written (postgres ${pgDdl.length}B, sqlite ${slDdl.length}B)`)
}

main()
