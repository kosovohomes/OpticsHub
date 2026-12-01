'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { api } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RatingStars } from '@/components/shared/rating-stars'
import { Star } from 'lucide-react'
import { toast } from 'sonner'

export type ReviewItem = {
  id: string
  rating: number
  title: string | null
  comment: string | null
  isVerifiedPurchase: boolean
  author: string
  createdAt: string
}

export function ProductReviews({ listingId, businessId, reviews, canReview }: {
  listingId: string
  businessId: string
  reviews: ReviewItem[]
  canReview: boolean
}) {
  const { t } = useI18n()
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await api<{ isVerifiedPurchase: boolean; isApproved: boolean }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ retailListingId: listingId, businessId, rating, title, comment }),
      })
      setSubmitted(res.isApproved ? 'approved' : 'pending')
      toast.success(t('product.reviewThanks'))
    } catch (err) {
      const code = (err as Error).message
      toast.error(code === 'UNAUTHENTICATED' ? t('wg.loginCta') : code === 'ALREADY_REVIEWED' ? t('product.reviewPending') : t('common.error'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div>
        <h2 className="mb-4 text-lg font-bold">{t('product.reviews', { count: reviews.length })}</h2>
        {reviews.length === 0 ? (
          <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t('product.noReviews')}</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold">{r.author.slice(0, 1)}</span>
                      <div>
                        <p className="text-sm font-semibold">{r.author}</p>
                        <p className="text-xs text-muted-foreground">{r.createdAt.slice(0, 10)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.isVerifiedPurchase && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">{t('review.verifiedPurchase')}</span>
                      )}
                      <RatingStars value={r.rating} />
                    </div>
                  </div>
                  {r.title && <p className="mt-2.5 text-sm font-semibold">{r.title}</p>}
                  {r.comment && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.comment}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Card className="h-fit">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-sm"><Star className="h-4 w-4 text-amber-400" />{t('product.writeReview')}</CardTitle>
        </CardHeader>
        <CardContent>
          {submitted ? (
            <p className="rounded-lg bg-accent p-3 text-sm">{submitted === 'approved' ? t('product.reviewThanks') : t('product.reviewPending')}</p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">{t('product.yourRating')}</p>
                <RatingStars value={rating} size="md" />
                <div className="mt-1 flex gap-1">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button key={r} type="button" onClick={() => setRating(r)} className="rounded border px-2 py-1 text-xs hover:bg-accent">
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('common.title')} maxLength={250} />
              <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('product.reviewComment')} rows={3} />
              <Button type="submit" className="w-full" disabled={submitting || !canReview}>
                {t('product.submitReview')}
              </Button>
              {!canReview && <p className="text-xs text-muted-foreground">{t('wg.loginCta')} →</p>}
            </form>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
