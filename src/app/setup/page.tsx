'use client'

/**
 * OpticsHub Jordan — /setup database bootstrap page.
 *
 * After deploying with a fresh hosted database (e.g. Vercel + Neon), open
 * /setup: it shows the database status and a one-click "Initialize" action
 * that creates the full schema and optional demo data. No CLI needed.
 */

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Database, CheckCircle2, XCircle, Loader2, ArrowRight, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Status = {
  reachable: boolean
  initialized: boolean
  provider: 'sqlite' | 'postgresql'
  counts?: Record<string, number>
  message?: string
}

type InitResult = { ok?: boolean; error?: string; message?: string; provider?: string; counts?: Record<string, number> }

const COUNT_LABELS: Record<string, string> = {
  users: 'Users / المستخدمون',
  businesses: 'Businesses / المنشآت',
  products: 'Products / المنتجات',
  retailListings: 'Retail listings / قوائم التجزئة',
  wholesaleOffers: 'Wholesale offers / عروض الجملة',
}

export default function SetupPage() {
  const [status, setStatus] = useState<Status | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<InitResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [demoData, setDemoData] = useState(true)

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/setup', { cache: 'no-store' })
      setStatus((await res.json()) as Status)
    } catch {
      setError('Failed to reach /api/setup on this server.')
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const initialize = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoData }),
      })
      const json = (await res.json()) as InitResult
      if (!res.ok) {
        setError(json.message || json.error || `Setup failed (${res.status})`)
        setResult(json)
      } else {
        setResult(json)
      }
      await loadStatus()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const initialized = status?.initialized || (result?.ok === true)

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-16 bg-background" dir="rtl">
      <div className="w-full max-w-lg rounded-2xl border bg-card p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Database className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground" lang="en">Database setup</h1>
            <p className="text-sm text-muted-foreground" lang="ar">تهيئة قاعدة البيانات</p>
          </div>
        </div>

        {!status && !error && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" lang="en">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking database status…
          </p>
        )}

        {status && (
          <div className="space-y-3 text-sm" lang="en">
            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <span className="text-muted-foreground">Provider</span>
              <span className="font-mono font-medium">{status.provider}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <span className="text-muted-foreground">Reachable</span>
              {status.reachable ? (
                <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-4 w-4" /> yes</span>
              ) : (
                <span className="flex items-center gap-1 text-red-700"><XCircle className="h-4 w-4" /> no</span>
              )}
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <span className="text-muted-foreground">Initialized</span>
              {initialized ? (
                <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-4 w-4" /> yes</span>
              ) : (
                <span className="flex items-center gap-1 text-amber-700"><XCircle className="h-4 w-4" /> no — empty database</span>
              )}
            </div>
            {status.message && <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{status.message}</p>}
          </div>
        )}

        {!initialized && status?.reachable && (
          <div className="mt-6 space-y-4">
            <label className="flex items-center gap-2 text-sm text-foreground" lang="en">
              <input
                type="checkbox"
                checked={demoData}
                onChange={(e) => setDemoData(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Load demo data (Jordanian shops, catalogue, orders — password Demo1234!)
            </label>
            <Button onClick={initialize} disabled={busy} className="w-full gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
              Initialize database / تهيئة قاعدة البيانات
            </Button>
            <p className="text-xs text-muted-foreground" lang="en">
              Creates every table from the Prisma schema. Safe: refuses to run once data exists.
            </p>
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-2" lang="en">
            {result.ok === true && (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                Database initialized successfully. / تمت تهيئة قاعدة البيانات بنجاح
              </p>
            )}
            {result.error === 'already_initialized' && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{result.message}</p>
            )}
            {result.error === 'setup_failed' && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" dir="ltr">{result.message}</p>
            )}
            {result.counts && (
              <div className="rounded-lg border px-3 py-2 text-xs space-y-1">
                {Object.entries(result.counts).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="text-muted-foreground">{COUNT_LABELS[k] || k}</span>
                    <span className="font-mono">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="mt-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" lang="en" dir="ltr">{error}</p>
        )}

        {initialized && (
          <div className="mt-6">
            <Button asChild className="w-full gap-2">
              <Link href="/">
                Go to homepage / الذهاب إلى الرئيسية <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
