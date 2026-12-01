/**
 * OpticsHub Jordan — Order status maps, transitions & pricing rules.
 */

export type RetailStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'
export type WholesaleStatus =
  | 'pending_supplier_confirmation' | 'confirmed' | 'rejected' | 'preparing'
  | 'dispatched' | 'delivered' | 'completed' | 'cancelled'
export type WholesalePaymentStatus = 'unpaid' | 'partially_paid' | 'paid' | 'disputed'

export const RETAIL_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
}

export const WHOLESALE_TRANSITIONS: Record<string, string[]> = {
  pending_supplier_confirmation: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'dispatched', 'cancelled'],
  preparing: ['dispatched', 'cancelled'],
  dispatched: ['delivered'],
  delivered: ['completed'],
  completed: [],
  rejected: [],
  cancelled: [],
}

/** Who may perform a wholesale status change: buyer business | supplier business | admin */
export const WHOLESALE_ACTORS: Record<string, ('buyer' | 'supplier' | 'admin')[]> = {
  confirmed: ['supplier', 'admin'],
  rejected: ['supplier', 'admin'],
  preparing: ['supplier', 'admin'],
  dispatched: ['supplier', 'admin'],
  delivered: ['supplier', 'admin', 'buyer'],
  completed: ['buyer', 'admin'],
  cancelled: ['buyer', 'supplier', 'admin'],
}

export function canTransition(map: Record<string, string[]>, from: string, to: string): boolean {
  return (map[from] || []).includes(to)
}

export function timestampFieldForWholesaleStatus(status: string): Record<string, Date> {
  const now = new Date()
  switch (status) {
    case 'confirmed': return { confirmedAt: now }
    case 'dispatched': return { dispatchedAt: now }
    case 'delivered': return { deliveredAt: now }
    case 'completed': return { completedAt: now }
    default: return {}
  }
}

// ---------- Wholesale tier pricing (spec §5.3: server-side validation) ----------

export type TierLike = { minQuantity: number; maxQuantity: number | null; unitPrice: number; sortOrder: number }

export type OfferLike = {
  baseWholesalePrice: number
  minOrderQuantity: number
  quantityIncrement: number
  stockQuantity: number | null
  isActive: boolean
  availableFrom: Date | null
  availableUntil: Date | null
}

export type TierResolution = { ok: true; unitPrice: number; appliedTierMinQty: number | null; lineTotal: number }
  | { ok: false; code: 'MOQ_NOT_MET' | 'INCREMENT_INVALID' | 'INACTIVE' | 'OUT_OF_WINDOW' | 'INSUFFICIENT_STOCK'; message: string }

/**
 * Validate quantity against MOQ / increment / availability / stock and
 * resolve the applicable price tier. Pure function — used by both the
 * order API and the UI preview.
 */
export function resolveWholesalePrice(offer: OfferLike, tiers: TierLike[], quantity: number): TierResolution {
  if (!offer.isActive) return { ok: false, code: 'INACTIVE', message: 'Offer is not active' }
  const now = new Date()
  if (offer.availableFrom && now < new Date(offer.availableFrom)) return { ok: false, code: 'OUT_OF_WINDOW', message: 'Offer not yet available' }
  if (offer.availableUntil && now > new Date(offer.availableUntil)) return { ok: false, code: 'OUT_OF_WINDOW', message: 'Offer expired' }
  if (!Number.isInteger(quantity) || quantity < offer.minOrderQuantity) {
    return { ok: false, code: 'MOQ_NOT_MET', message: `Minimum order quantity is ${offer.minOrderQuantity}` }
  }
  if (offer.quantityIncrement > 1 && (quantity - offer.minOrderQuantity) % offer.quantityIncrement !== 0) {
    return { ok: false, code: 'INCREMENT_INVALID', message: `Quantity must advance in steps of ${offer.quantityIncrement} above MOQ ${offer.minOrderQuantity}` }
  }
  if (offer.stockQuantity !== null && offer.stockQuantity < quantity) {
    return { ok: false, code: 'INSUFFICIENT_STOCK', message: `Only ${offer.stockQuantity} units available` }
  }
  const sorted = [...tiers].sort((a, b) => a.minQuantity - b.minQuantity)
  let unitPrice = offer.baseWholesalePrice
  let appliedTierMinQty: number | null = null
  for (const tier of sorted) {
    if (quantity >= tier.minQuantity && (tier.maxQuantity === null || quantity <= tier.maxQuantity)) {
      unitPrice = tier.unitPrice
      appliedTierMinQty = tier.minQuantity
    }
  }
  // Prefer highest applicable minQuantity threshold when ranges overlap
  const eligible = sorted.filter((t) => quantity >= t.minQuantity)
  if (eligible.length > 0) {
    const best = eligible[eligible.length - 1]
    unitPrice = best.unitPrice
    appliedTierMinQty = best.minQuantity
  }
  return { ok: true, unitPrice, appliedTierMinQty, lineTotal: round3(unitPrice * quantity) }
}

export function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

export function computeCommission(subtotal: number, ratePercent: number): number {
  return round3((subtotal * ratePercent) / 100)
}

/**
 * Validate tier list for an offer: min <= max, sorted, non-overlapping.
 * Returns null when valid, otherwise a reason string.
 */
export function validateTiers(
  tiers: { minQuantity: number; maxQuantity: number | null; unitPrice: number }[],
  moq: number
): string | null {
  const sorted = [...tiers].sort((a, b) => a.minQuantity - b.minQuantity)
  for (const t of sorted) {
    if (!Number.isInteger(t.minQuantity) || t.minQuantity < moq) return 'Tier minQuantity must be an integer >= MOQ'
    if (t.maxQuantity !== null && t.maxQuantity < t.minQuantity) return 'Tier maxQuantity must be >= minQuantity'
    if (!(t.unitPrice > 0)) return 'Tier unitPrice must be positive'
  }
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]
    const cur = sorted[i]
    if (prev.maxQuantity !== null && cur.minQuantity <= prev.maxQuantity) return 'Tier ranges overlap'
  }
  return null
}
