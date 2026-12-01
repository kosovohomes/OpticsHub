/**
 * OpticsHub Jordan — Prisma provider switch.
 *
 * The canonical production database is PostgreSQL (Vercel / Neon / Supabase
 * / RDS). Local development and preview use SQLite for one-command runs.
 * The models are provider-agnostic (String @default(uuid()) ids, Json for
 * scalar lists), so the ONLY difference is the datasource provider line.
 *
 * Usage:
 *   bun scripts/prisma-provider.ts postgres   # or: bun run db:use:postgres
 *   bun scripts/prisma-provider.ts sqlite     # or: bun run db:use:sqlite
 *
 * The switch is written into prisma/schema.prisma — commit it so CI builds
 * and Vercel deploys against the intended provider.
 */
import { readFileSync, writeFileSync } from 'fs'

const schemaPath = 'prisma/schema.prisma'

function main() {
  const target = (process.argv[2] || process.env.PRISMA_PROVIDER || '').toLowerCase()
  if (target !== 'postgres' && target !== 'postgresql' && target !== 'sqlite') {
    console.error('Usage: bun scripts/prisma-provider.ts <sqlite|postgres>')
    process.exit(1)
  }
  const provider = target === 'sqlite' ? 'sqlite' : 'postgresql'

  const current = readFileSync(schemaPath, 'utf8')
  const match = /datasource\s+db\s+\{[^}]*?provider\s*=\s*"(sqlite|postgresql)"/s.exec(current)
  if (!match) {
    console.error('Could not find datasource provider in prisma/schema.prisma')
    process.exit(1)
  }
  if (match[1] === provider) {
    console.log(`prisma/schema.prisma already uses provider "${provider}"`)
    return
  }
  // Only the datasource provider matches this regex — the generator uses
  // "prisma-client-js", which cannot collide with (sqlite|postgresql).
  const updated = current.replace(
    /datasource\s+db\s+\{([^}]*?)provider\s*=\s*"(sqlite|postgresql)"/s,
    (_m, body) => `datasource db {${body}provider = "${provider}"`,
  )
  writeFileSync(schemaPath, updated)
  console.log(`prisma/schema.prisma switched: ${match[1]} -> ${provider}`)
  console.log('Next: regenerate the client and (for the new provider) push the schema:')
  console.log(`  bunx prisma generate`)
  console.log(`  DATABASE_URL="<${provider === 'sqlite' ? 'file:…' : 'postgresql://…'}>" bun run db:push`)
}

main()
