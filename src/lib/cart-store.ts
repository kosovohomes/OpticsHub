'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type CartItem = {
  listingId: string
  businessId: string
  businessName: string
  businessSlug: string
  nameEn: string
  nameAr: string
  price: number
  qty: number
  maxStock: number
  image: string | null
}

type CartState = {
  items: CartItem[]
  add: (item: Omit<CartItem, 'qty'>, qty?: number) => void
  remove: (listingId: string) => void
  setQty: (listingId: string, qty: number) => void
  clear: () => void
  clearBusiness: (businessId: string) => void
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (item, qty = 1) =>
        set((state) => {
          const existing = state.items.find((i) => i.listingId === item.listingId)
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.listingId === item.listingId
                  ? { ...i, qty: Math.min(i.qty + qty, Math.max(i.maxStock, 1)) }
                  : i
              ),
            }
          }
          return { items: [...state.items, { ...item, qty: Math.max(1, qty) }] }
        }),
      remove: (listingId) => set((s) => ({ items: s.items.filter((i) => i.listingId !== listingId) })),
      setQty: (listingId, qty) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.listingId === listingId ? { ...i, qty: Math.max(1, Math.min(qty, Math.max(i.maxStock, 1))) } : i
          ),
        })),
      clear: () => set({ items: [] }),
      clearBusiness: (businessId) => set((s) => ({ items: s.items.filter((i) => i.businessId !== businessId) })),
    }),
    { name: 'ohj-cart' }
  )
)

export function groupByBusiness(items: CartItem[]): Record<string, CartItem[]> {
  const groups: Record<string, CartItem[]> = {}
  for (const item of items) {
    if (!groups[item.businessId]) groups[item.businessId] = []
    groups[item.businessId].push(item)
  }
  return groups
}
