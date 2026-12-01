'use client'

import { useI18n } from '@/lib/i18n/provider'
import type { DictKey } from '@/lib/i18n/dictionaries'

/** Locale-aware business name. */
export function BizName({ nameEn, nameAr, className }: { nameEn?: string | null; nameAr?: string | null; className?: string }) {
  const { locale } = useI18n()
  const name = locale === 'ar' ? (nameAr || nameEn) : (nameEn || nameAr)
  return <span className={className}>{name || '—'}</span>
}

/** Locale-aware product name. */
export function ProductName({ nameEn, nameAr, className }: { nameEn?: string | null; nameAr?: string | null; className?: string }) {
  const { locale } = useI18n()
  const name = locale === 'ar' ? (nameAr || nameEn) : (nameEn || nameAr)
  return <span className={className}>{name || '—'}</span>
}

export function T({ k, vars }: { k: DictKey; vars?: Record<string, string | number> }) {
  const { t } = useI18n()
  return <>{t(k, vars)}</>
}
