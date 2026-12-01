'use client'

import { useI18n } from '@/lib/i18n/provider'
import { Star } from 'lucide-react'

export function RatingStars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5'
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${cls} ${i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40'}`}
        />
      ))}
    </span>
  )
}

export function RatingLine({ value, count }: { value: number; count?: number }) {
  const { t } = useI18n()
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <RatingStars value={value} />
      <span className="tabular-nums">{value.toFixed(1)}</span>
      {typeof count === 'number' && <span>({count})</span>}
      <span className="sr-only">{t('shop.rating')}</span>
    </span>
  )
}
