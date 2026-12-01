'use client'

import { useI18n } from '@/lib/i18n/provider'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/client'
import { RatingStars } from '@/components/shared/rating-stars'
import { EmptyState, SectionTitle } from '@/components/shared/widgets'
import { ReviewApproveButton } from '@/components/admin/admin-actions'
import { Card, CardContent } from '@/components/ui/card'
import { Star } from 'lucide-react'

type PendingReview = {
  id: string
  rating: number
  title: string | null
  comment: string | null
  isVerifiedPurchase: boolean
  createdAt: string
  business: { slug: string; legalNameEn: string | null; tradeNameEn: string | null } | null
  customer: { fullName: string } | null
  retailListing: { id: string; productMaster: { nameEn: string } } | null
}

export default function AdminReviewsPage() {
  const { t } = useI18n()
  const reviews = useApi<{ items: PendingReview[] }>(() => api('/api/admin/reviews'), [])
  const items = reviews.data?.items || []

  return (
    <div className="space-y-6">
      <SectionTitle>{`${t('ad.reviews')} (${items.length})`}</SectionTitle>

      {reviews.loading && !reviews.data ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      ) : items.length === 0 ? (
        <EmptyState icon={<Star className="h-10 w-10" />} title={t('common.saved')} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((r) => (
            <Card key={r.id}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{r.customer?.fullName || t('review.anonymous')}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.business?.tradeNameEn || r.business?.legalNameEn || '—'}
                      {r.retailListing ? ` · ${r.retailListing.productMaster.nameEn}` : ''}
                      {' · '}{r.createdAt.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.isVerifiedPurchase && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">{t('review.verifiedPurchase')}</span>}
                    <RatingStars value={r.rating} />
                  </div>
                </div>
                {r.title && <p className="text-sm font-medium">{r.title}</p>}
                {r.comment && <p className="text-sm text-muted-foreground leading-relaxed">{r.comment}</p>}
                <div className="flex justify-end pt-1">
                  <ReviewApproveButton reviewId={r.id} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
