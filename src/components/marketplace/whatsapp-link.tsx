'use client'

import { useI18n } from '@/lib/i18n/provider'
import { Button } from '@/components/ui/button'
import { MessageCircle } from 'lucide-react'

export function WhatsAppLink({ phone, text }: { phone: string; text?: string }) {
  const { t } = useI18n()
  const digits = phone.replace(/[^\d]/g, '')
  const href = `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
  return (
    <Button variant="outline" className="w-full" asChild>
      <a href={href} target="_blank" rel="noreferrer">
        <MessageCircle className="me-2 h-4 w-4 text-emerald-600" />
        {t('product.askOnWhatsApp')}
      </a>
    </Button>
  )
}
