export type WholesaleGate = { state: 'auth' | 'no_business' | 'unverified' | 'open'; verificationStatus?: string }

export type WholesaleOfferItem = {
  id: string
  sku: string | null
  basePrice: number
  moq: number
  increment: number
  stock: number | null
  tiers: { minQuantity: number; maxQuantity: number | null; unitPrice: number }[]
  product: { id: string; nameEn: string; nameAr: string; modelCode: string | null; brand: string | null; categorySlug: string | null; image: string | null }
  supplier: { id: string; slug: string; nameEn: string; nameAr: string; city: string | null; whatsapp: string; email: string }
}
