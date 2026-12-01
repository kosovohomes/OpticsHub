/**
 * Functional test of the /api/setup bootstrap flow (SQLite path).
 * Runs against a throwaway database file — safe to re-run.
 */
process.env.DATABASE_URL = `file:${process.cwd()}/db/setup-test.db`

const { GET, POST } = await import('../src/app/api/setup/route')

function mkReq(body?: unknown): Request {
  return new Request('http://localhost:3000/api/setup', {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function check(label: string, cond: boolean, extra?: unknown) {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${label}`, cond ? '' : JSON.stringify(extra))
  if (!cond) process.exitCode = 1
}

const j = async (r: Response) => (await r.json()) as any

// 1. status on a fresh (nonexistent) database
let res = await GET(mkReq())
let body = await j(res)
check('GET status 200', res.status === 200, body)
check('fresh db: reachable', body.reachable === true, body)
check('fresh db: not initialized', body.initialized === false, body)
check('fresh db: provider sqlite', body.provider === 'sqlite', body)

// 2. POST initialize with demo data
res = await POST(mkReq({ demoData: true }))
body = await j(res)
check('POST initialize 200', res.status === 200, body)
check('POST ok flag', body.ok === true, body)
check('seeded users >= 11', (body.counts?.users ?? 0) >= 11, body.counts)
check('seeded businesses >= 5', (body.counts?.businesses ?? 0) >= 5, body.counts)
check('seeded products >= 20', (body.counts?.products ?? 0) >= 20, body.counts)

// 3. status now initialized
res = await GET(mkReq())
body = await j(res)
check('GET after init: initialized', body.initialized === true && body.counts?.users >= 11, body)

// 4. POST again → refused
res = await POST(mkReq({ demoData: false }))
body = await j(res)
check('POST re-init refused 409', res.status === 409, body)
check('refused: already_initialized', body.error === 'already_initialized', body)

process.exit(process.exitCode || 0)
