'use client'

/**
 * OpticsHub Jordan — global route error boundary.
 *
 * Server-side render failures (for example a missing or unreachable
 * DATABASE_URL on a fresh deployment) surface here with the Next.js
 * digest so the failure is readable instead of a blank screen.
 */

import { useEffect } from 'react'
import { AlertTriangle, RotateCcw, Home, MailWarning } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Surface the digest in the console for support/triage.
    console.error('[OpticsHub] route error', error.digest ?? error.message)
  }, [error])

  const digest = error.digest

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-background" dir="rtl">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <AlertTriangle className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="text-xl font-semibold text-foreground" lang="ar">
          حدث خطأ غير متوقع
        </h1>
        <p className="mt-1 text-lg font-medium text-foreground" lang="en">
          Something went wrong
        </p>
        <p className="mt-3 text-sm text-muted-foreground" lang="en">
          If you just deployed, check the environment variables — the app needs{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs" dir="ltr">DATABASE_URL</code> (a
          reachable PostgreSQL database) and{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs" dir="ltr">AUTH_SECRET</code> to be set.
          Once the database is connected, open{' '}
          <a href="/setup" className="font-medium underline underline-offset-2" dir="ltr">/setup</a>{' '}
          to initialize the schema (one click).
        </p>
        <div className="mt-4 rounded-lg bg-muted/60 px-3 py-2" dir="ltr">
          <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <MailWarning className="h-3.5 w-3.5" aria-hidden />
            {digest ? (
              <>
                digest: <span className="font-mono">{digest}</span>
              </>
            ) : (
              error.message || 'unknown error'
            )}
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center" dir="ltr">
          <Button onClick={reset} variant="default" className="gap-2">
            <RotateCcw className="h-4 w-4" aria-hidden />
            Try again / إعادة المحاولة
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <a href="/">
              <Home className="h-4 w-4" aria-hidden />
              Home / الرئيسية
            </a>
          </Button>
        </div>
      </div>
    </div>
  )
}
