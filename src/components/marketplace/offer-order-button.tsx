'use client'

import { useState } from 'react'
import { useI18n } from '@/lib/i18n/provider'
import { Button } from '@/components/ui/button'
import { OrderDialog } from '@/components/marketplace/order-dialog'
import type { WholesaleOfferItem } from '@/lib/offer-types'

export function OfferOrderButton({ offer, disabled }: { offer: WholesaleOfferItem; disabled?: boolean }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="lg" className="w-full" onClick={() => setOpen(true)} disabled={disabled}>
        {t('ws.orderNow')}
      </Button>
      {disabled && <p className="text-xs text-muted-foreground text-center">{t('err.mustVerify')}</p>}
      <OrderDialog offer={offer} onClose={() => setOpen(false)} />
    </>
  )
}
