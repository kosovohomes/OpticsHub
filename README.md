# OpticsHub Jordan

**Multi-Tenant Eyeglasses & Optics Marketplace + B2B Wholesale Platform**

A working reference implementation of the OpticsHub Jordan PRD v1.1 — a multi-tenant SaaS platform for the Jordanian optical industry combining:

- **B2C Customer Marketplace** — customers discover eyewear from multiple verified optical shops, see the seller on every product, and buy directly from that shop.
- **B2B Wholesale Marketplace** — verified optical shops purchase directly from wholesalers/distributors with MOQ, quantity price tiers and offline payment tracking.

> OpticsHub is a **marketplace facilitator**, not the merchant of record. Shops own their customers and fulfillment; suppliers own their offers and order acceptance. Wholesale payments are arranged **offline** — the platform records status only.

---

## Feature matrix (initial release, per PRD §2)

| Area | Implemented |
| --- | --- |
| Public B2C marketplace | Discovery with filters (category, brand, frame shape/material, lens type, gender, city, price, rating), sort, search |
| Individual shop pages | `/shops/{slug}` with branding, catalogue, reviews, contact & CliQ details |
| Wholesale marketplace | Verified-shop-only access gate, offers with MOQ + quantity tiers + stock, supplier filter |
| Direct wholesale ordering | Server-side validation of MOQ, quantity increment, tiers, availability window and stock |
| Order lifecycle | `pending_supplier_confirmation → confirmed → preparing → dispatched → delivered → completed` (+ rejected/cancelled) with full status history timeline |
| Offline payments | Payment records by either party (`partial` / `full` / `disputed`), recomputed `unpaid / partially_paid / paid / disputed` status — independent of fulfillment |
| Retail vendor dashboard | Listings CRUD (shared ProductMaster or shop-specific), orders + status machine, shipping zones, commission statements, team & permissions |
| Supplier dashboard | Offer CRUD with tier editor, incoming orders processing, payment recording |
| Buyer dashboard | Purchasing view, receipt confirmation, cancellation, payments |
| Admin panel | Platform analytics, verification queue (documents + decisions), business management (commission rate, suspend, plan assignment), order monitoring, review moderation, audit logs |
| Verification | Business registration → document upload → platform review → verified badge + wholesale access |
| Multi-tenancy | Central `Business` entity, capabilities (`retail_shop` / `wholesale_supplier`), `BusinessMembership` with role + permission matrix, tenant-scoped queries |
| Bilingual | Arabic + English with full RTL/LTR, persisted per user, locale-aware product/business names |
| Commission engine | Platform-configurable variable rate per shop, **snapshotted at order creation**, monthly ledger + statements |
| Business rules (§8) | Commission on retail only · one supplier per wholesale order · one shop per retail order · snapshots on every order item · concurrency-safe stock reservation · auditable transitions · immutable order history |

## Tech stack

- **Next.js 16 (App Router) + TypeScript 5** — UI and API route handlers in one deployable
- **Tailwind CSS 4 + shadcn/ui** — design system (teal theme, RTL-aware logical spacing)
- **Prisma + SQLite** for development/preview (canonical schema targets **PostgreSQL**, see below)
- **Custom auth** — HS256 JWT sessions in HttpOnly cookies + scrypt password hashing (zero extra deps)
- **Zustand** (persisted cart) + lightweight data-fetch hook + TanStack-compatible patterns
- Modular server logic in `src/lib/*` (auth, session/tenancy, permissions, orders/pricing, i18n, audit)

> The PRD recommends NestJS + PostgreSQL + Meilisearch + Redis. This implementation keeps the same modular service boundaries inside Next.js API routes, uses SQLite for one-command local runs, uses indexed Prisma `contains` search instead of Meilisearch, and relies on conditional-update transactions instead of Redis queues. Swap points are documented below.

## Quick start

The repo's schema defaults to **PostgreSQL** (production / Vercel). For local
development, switch to SQLite first:

```bash
bun install            # or: npm install / pnpm install
cp .env.example .env   # DATABASE_URL points to ./db/custom.db
bun run db:use:sqlite  # local dev provider (repo default is PostgreSQL)
bun run db:push        # create schema
bun run db:seed        # seed demo data (Jordanian shops, suppliers, orders…)
bun run dev            # http://localhost:3000
```

Alternatively, keep the PostgreSQL provider and point `DATABASE_URL` at any
hosted Postgres (Neon, Supabase, …) — no provider switch needed.

Lint & type checks:

```bash
bun run lint
bunx tsc --noEmit
```

End-to-end API smoke test (43 checks — auth, gating, MOQ/tier validation, lifecycle, payments, tenancy isolation, checkout, admin):

```bash
bun run smoke   # requires the dev server running on :3000
```

## Demo accounts

Password for all demo users: **`Demo1234!`** — the login page also offers one-click demo buttons.

| Email | Role |
| --- | --- |
| `admin@opticshub.jo` | Platform admin (admin panel) |
| `support@opticshub.jo` | Platform support |
| `customer@opticshub.jo` | End customer (Sara) |
| `shop1@opticshub.jo` | Owner, Amman Optics (verified retail shop) — Arabic UI |
| `shop2@opticshub.jo` | Owner, Irbid Vision Center (verified retail shop) — English UI |
| `shop3@opticshub.jo` | Owner, Zarqa Optical House (**pending verification** — see the wholesale gate) |
| `staff1@opticshub.jo` | Staff at Amman Optics with `wholesale.buy` + `retail.orders` grants |
| `supplier1@opticshub.jo` | Owner, Shadid Optical Supplies (wholesale supplier) |
| `manager1@opticshub.jo` | Manager at Shadid Supplies |
| `supplier2@opticshub.jo` | Owner, Qaddoumi Wholesale Optics |
| `layla@opticshub.jo` | Second customer |

### Suggested demo walk-through

1. **Customer** — browse `/products`, add items from two shops, open `/cart` (see the split notice), checkout → two independent orders with per-shop shipping.
2. **Shop owner** (`shop1@`), `/dashboard` — confirm/ship the incoming order, check commission statements; `/dashboard/purchasing` — see the seeded wholesale order with tier pricing and paid status.
3. **Supplier** (`supplier2@`), `/dashboard/wholesale/orders` — confirm the pending order, advance preparing → dispatched, record a partial then full payment and watch the payment status recompute.
4. **Pending shop** (`shop3@`) — visit `/wholesale` to see the verification gate, then upload a document in `/dashboard/settings`.
5. **Admin** (`admin@`), `/admin` — approve Zarqa Optical in the verification queue, tune a commission rate, assign a plan, browse audit logs.

## Architecture

```
src/
├── app/
│   ├── (public)/            # marketplace: home, products, shops, wholesale, cart, checkout, auth, account
│   ├── dashboard/           # tenant dashboard (role/capability-aware sidebar + business switcher)
│   ├── admin/               # platform admin panel
│   └── api/                 # route handlers (auth, businesses, catalog, orders, wholesale, admin)
├── components/              # shared + marketplace + dashboard + admin components (shadcn/ui)
├── lib/
│   ├── auth.ts              # scrypt hashing, HS256 JWT, cookies, order numbers
│   ├── session.ts           # authenticated user + tenant context resolution (cookie hint re-validated)
│   ├── permissions.ts       # role defaults + per-membership JSON grants, `can()`
│   ├── orders.ts            # status machines, tier pricing engine, commission, tier validation
│   ├── i18n/                # AR/EN dictionaries + server helper + client provider (RTL)
│   ├── audit.ts             # audit log writer
│   ├── cart-store.ts        # zustand persisted multi-shop cart
│   └── db.ts                # prisma client
└── hooks/use-api.ts         # minimal data-fetch hook
prisma/
├── schema.prisma            # PRD v1.1 schema (SQLite build)
└── seed.ts                  # full demo dataset
scripts/smoke-test.ts        # 43-check E2E API test
```

### Multi-tenant rules enforced in code

- Every tenant-owned query is scoped by `businessId` resolved from the **authenticated membership** — the `ohj_biz` cookie is only a preference hint, never trusted for writes.
- Wholesale order detail/status/payments verify the caller is the buyer, the supplier, or a platform admin (`WHOLESALE_ACTORS` matrix).
- Lifecycle transitions are validated against explicit state machines; every change writes `WholesaleOrderStatusHistory` and an `AuditLog` entry.
- Stock reservation uses a conditional `updateMany` (`stockQuantity >= qty`) inside a transaction — oversell is impossible even under concurrency (see smoke test §9).
- Deleting listings/offers with order history **deactivates** instead of hard-deleting, keeping historical order data immutable (PRD §8).

### Switching to PostgreSQL (production)

The canonical spec targets PostgreSQL. The SQLite build adapts it as follows — revert these when moving to Postgres:

1. `datasource db { provider = "postgresql" }` + `DATABASE_URL="postgresql://…"`
2. Re-add native attributes from the PRD: `@db.Uuid` on ids, `@db.VarChar(n)`, `@db.Decimal(12,3)` on money, `@db.Inet` on `AuditLog.ipAddress`, `@db.Date` on availability/period columns.
3. Scalar lists: `ShippingZone.cities` and `Attribute.appliesTo` are `Json` here — on Postgres either keep Json or convert to `String[]` (update the seed + two call sites).
4. Optionally enable PostgreSQL **Row-Level Security** as defense-in-depth (PRD §6) — application-level scoping is already enforced.

Other swap points:

- **Search**: replace the `contains` filters in `src/app/api/products/route.ts` and `wholesale-offers/route.ts` with a Meilisearch client; the response shapes stay identical.
- **File storage**: verification documents accept small files stored as data URLs (`≤1 MB`); point `BusinessDocument.fileUrl` at S3/R2 presigned uploads for production.
- **Auth**: `src/lib/auth.ts` is dependency-free (scrypt + HMAC-JWT). For managed auth, swap the session helpers in `src/lib/session.ts` — guards stay unchanged.

## API surface (route handlers)

| Method + path | Purpose |
| --- | --- |
| `POST /api/auth/register` · `login` · `logout` · `GET /api/auth/me` | Account + session + memberships |
| `POST /api/businesses` | Register business (becomes owner membership) |
| `GET/PATCH /api/businesses/{id}` | Business profile (settings.manage) |
| `POST /api/businesses/{id}/documents` | Upload verification document |
| `GET/POST /api/businesses/{id}/members` · `PATCH/DELETE …/members/{mid}` | Team & permission management |
| `POST /api/businesses/switch` | Switch active business (membership-validated) |
| `GET /api/products` · `GET /api/masters` | Public discovery; catalogue masters |
| `GET/POST /api/retail-listings` · `PATCH/DELETE /{id}` | Vendor listing CRUD |
| `GET/POST /api/wholesale-offers` · `PATCH/DELETE /{id}` | Wholesale catalogue (gated) + offer CRUD |
| `POST /api/checkout` | Multi-shop split checkout, commission snapshot, safe stock |
| `GET /api/retail-orders` · `PATCH /{id}` | Customer/shop scoped order views + status machine |
| `GET/POST /api/wholesale-orders` | Buyer/supplier scoped lists + direct order creation |
| `GET /api/wholesale-orders/{id}` | Detail incl. timeline + payments (party-checked) |
| `POST …/{id}/status` · `POST …/{id}/payments` | Lifecycle transitions; offline payment records |
| `GET/POST /api/shipping-zones` (+ `{id}` CRUD) | Zones (public read for checkout by `?businessId`) |
| `POST /api/reviews` | Product/shop reviews with verified-purchase detection |
| `GET /api/admin/stats` · `GET /api/admin/businesses` · `PATCH /api/admin/businesses/{id}` · `PATCH …/documents/{docId}` · `GET/POST /api/admin/plans` · `GET /api/admin/audit-logs` · `GET/POST /api/admin/reviews` | Platform administration |

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Dev server on :3000 |
| `bun run lint` | ESLint |
| `bun run db:push` / `db:generate` / `db:seed` | Prisma schema push / client / demo seed |
| `bun run db:use:postgres` / `db:use:sqlite` | Switch `prisma/schema.prisma` provider (then push) |
| `bun scripts/gen-db-ddl.ts` | Regenerate `src/lib/db-ddl.ts` after schema changes |
| `bun run build` | Production build (used by CI and Vercel) |
| `bun run build:standalone` | Build + assemble `output: "standalone"` for self-hosting |
| `bun run smoke` | E2E API smoke test (dev server must be running) |

## Deployment

### Vercel (production)

Vercel's serverless filesystem is ephemeral, so **production requires a hosted
PostgreSQL database** (Neon, Supabase, Vercel Postgres, RDS, …). The schema in
this repo defaults to `provider = "postgresql"`; SQLite is a local-dev switch
(`bun run db:use:sqlite`). If the database is missing or unreachable, every SSR
page (they are all `force-dynamic` and query Prisma directly) fails with
"server-side exception" — the app then shows a styled error page linking to
`/setup`.

#### Option A — dashboard only (no CLI)

1. Create a Postgres database in the Vercel dashboard (Storage → Create →
   Postgres, or a Neon/Supabase instance) and link it to the project — Vercel
   injects `DATABASE_URL` automatically.
2. Add the `AUTH_SECRET` environment variable (long random string, e.g.
   `openssl rand -hex 32`).
3. Deploy, then open **`https://<your-domain>/setup`** and click
   **Initialize database** — it creates every table from the Prisma schema and
   (optionally) loads the demo catalogue. The page refuses to run once data
   exists, so it cannot damage a live database.

#### Option B — CLI (migrate from your machine)

```bash
bun run db:use:postgres      # ensure provider = "postgresql" (already the repo default)
# use the DIRECT connection string for schema operations:
DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" bun run db:push
DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" bun run db:seed   # optional demo data
```

Then set env vars on Vercel and deploy:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | pooled Postgres URL, e.g. `postgresql://…?sslmode=require` — for Neon/PgBouncer pooled endpoints append `&pgbouncer=true&connection_limit=1` |
| `AUTH_SECRET` | long random string — sessions are signed with it |

The build runs `next build`; `prisma generate` runs automatically on install
via the `postinstall` script.

### Self-hosting (standalone output)

```bash
bun run db:use:sqlite        # or keep PostgreSQL and set DATABASE_URL
bun run build:standalone
NODE_ENV=production bun .next/standalone/server.js   # reverse proxy on :3000
```

Mount a persistent volume for `db/` (SQLite) — or point at PostgreSQL as
above, which is the recommended production path. The dev-only Next.js overlay
is disabled in production builds automatically.

### Database bootstrap internals

`/setup` + `/api/setup` execute the generated DDL (`src/lib/db-ddl.ts`) via
`prisma migrate diff --from-empty`. Regenerate it after schema changes with
`bun scripts/gen-db-ddl.ts`. The endpoint only initializes an **empty**
database and returns `409 already_initialized` afterwards.

## License

MIT — see [LICENSE](LICENSE).
