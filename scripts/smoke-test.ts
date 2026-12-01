/**
 * OpticsHub Jordan — end-to-end API smoke test.
 * Exercises auth, tenancy isolation, checkout, commission snapshot,
 * wholesale gating, MOQ/tier validation, order lifecycle, offline payments
 * and admin verification against the running dev server.
 * Idempotent: safe to re-run against a previously seeded/smoked database.
 */
import { PrismaClient } from '@prisma/client'

const BASE = 'http://localhost:3000'

let failures = 0
let checks = 0

function assert(cond: boolean, label: string, extra?: unknown) {
  checks++
  if (cond) console.log(`  OK ${label}`)
  else {
    failures++
    console.log(`  FAIL: ${label}`, extra !== undefined ? JSON.stringify(extra).slice(0, 200) : '')
  }
}

function client() {
  let cookie = ''
  return {
    async call(path: string, init: RequestInit = {}) {
      const res = await fetch(BASE + path, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...(init.headers || {}) },
      })
      const setCookie = (res.headers as any).getSetCookie?.() || []
      for (const c of setCookie) {
        const pair = c.split(';')[0]
        if (pair.startsWith('ohj_token') || pair.startsWith('ohj_biz') || pair.startsWith('ohj_locale')) {
          cookie = cookie ? cookie.split('; ').filter((x: string) => !x.startsWith(pair.split('=')[0])).concat(pair).join('; ') : pair
        }
      }
      let json: any = null
      try { json = await res.json() } catch { json = null }
      return { status: res.status, json }
    },
  }
}

async function main() {
  console.log('- 1. Auth -')
  const customer = client()
  let r = await customer.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'customer@opticshub.jo', password: 'Demo1234!' }) })
  assert(r.status === 200, 'customer login', r.json)
  r = await customer.call('/api/auth/me')
  assert(r.json?.user?.email === 'customer@opticshub.jo', 'me returns user', r.json)

  const badLogin = client()
  r = await badLogin.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'customer@opticshub.jo', password: 'wrong' }) })
  assert(r.status === 401, 'wrong password rejected')

  console.log('- 2. Public catalogue -')
  r = await customer.call('/api/products?limit=100')
  assert(r.json.total >= 20, `public products visible (${r.json.total})`)
  const firstItem = r.json.items[0]
  assert(firstItem.shop.isVerified === true, 'only verified shops in public feed')
  r = await customer.call('/api/products?q=aviator')
  assert(r.json.items.length >= 1, 'search works')

  console.log('- 3. Wholesale gate -')
  r = await customer.call('/api/wholesale-offers')
  assert(r.json.gated === 'NO_BUSINESS' && r.json.items.length === 0, 'customer without business is gated', r.json)

  const pendingShop = client()
  await pendingShop.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'shop3@opticshub.jo', password: 'Demo1234!' }) })
  r = await pendingShop.call('/api/wholesale-offers')
  assert(r.json.gated === 'UNVERIFIED', 'pending shop blocked from wholesale', r.json)

  const buyer = client()
  await buyer.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'shop2@opticshub.jo', password: 'Demo1234!' }) })
  r = await buyer.call('/api/wholesale-offers')
  assert(r.json.gated === null && r.json.items.length >= 10, `verified shop sees offers (${r.json.items.length})`)
  const offer = r.json.items.find((o: any) => o.moq === 12 && o.tiers.length >= 2)
  assert(!!offer, 'tiered offer found')

  console.log('- 4. Wholesale ordering: validation -')
  r = await buyer.call('/api/wholesale-orders', { method: 'POST', body: JSON.stringify({ supplierBusinessId: offer.supplier.id, items: [{ offerId: offer.id, qty: 1 }] }) })
  assert(r.status === 409 && r.json.error === 'MOQ_NOT_MET', 'MOQ violation rejected', r.json)
  r = await buyer.call('/api/wholesale-orders', { method: 'POST', body: JSON.stringify({ supplierBusinessId: offer.supplier.id, items: [{ offerId: offer.id, qty: 15 }] }) })
  assert(r.status === 409 && r.json.error === 'INCREMENT_INVALID', 'increment violation rejected', r.json)

  console.log('- 5. Wholesale ordering: valid order + tier pricing -')
  const qty48 = 48
  const tier48 = offer.tiers.find((t: any) => qty48 >= t.minQuantity && (!t.maxQuantity || qty48 <= t.maxQuantity))
  r = await buyer.call('/api/wholesale-orders', { method: 'POST', body: JSON.stringify({ supplierBusinessId: offer.supplier.id, items: [{ offerId: offer.id, qty: qty48 }], paymentArrangement: 'CliQ after dispatch' }) })
  assert(r.status === 200, 'wholesale order created', r.json)
  assert(Math.abs(r.json.subtotal - tier48.unitPrice * qty48) < 0.01, `tier price applied (${r.json.subtotal} = ${tier48.unitPrice}x${qty48})`)
  const wsOrderId = r.json.id

  console.log('- 6. Wholesale lifecycle -')
  const supplier = client()
  await supplier.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'manager1@opticshub.jo', password: 'Demo1234!' }) })

  r = await buyer.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'confirmed' }) })
  assert(r.status === 403 && r.json.error === 'ACTOR_NOT_ALLOWED', 'buyer cannot confirm own order', r.json)

  r = await supplier.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'confirmed', notes: 'In stock' }) })
  assert(r.status === 200, 'supplier confirms', r.json)
  r = await supplier.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'dispatched' }) })
  assert(r.status === 200, 'supplier dispatches', r.json)
  r = await supplier.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'delivered' }) })
  assert(r.status === 200, 'supplier delivers', r.json)
  r = await buyer.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'completed', notes: 'Received in full' }) })
  assert(r.status === 200, 'buyer records receipt', r.json)
  r = await supplier.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'preparing' }) })
  assert(r.status === 400 && r.json.error === 'ILLEGAL_TRANSITION', 'illegal transition blocked', r.json)

  r = await buyer.call(`/api/wholesale-orders/${wsOrderId}`)
  assert(r.json.statusHistory.length === 5, `full timeline recorded (${r.json.statusHistory.length} events)`)

  console.log('- 7. Offline payments -')
  r = await buyer.call(`/api/wholesale-orders/${wsOrderId}/payments`, { method: 'POST', body: JSON.stringify({ amount: 500, paymentMethod: 'cliq', paymentReference: 'CLQ-TEST-1', recordType: 'partial' }) })
  assert(r.json.paymentStatus === 'partially_paid', 'partial payment -> partially_paid', r.json)
  r = await supplier.call(`/api/wholesale-orders/${wsOrderId}/payments`, { method: 'POST', body: JSON.stringify({ amount: 9999, recordType: 'full', paymentMethod: 'cash', paymentReference: 'Receipt 1' }) })
  assert(r.json.paymentStatus === 'paid', 'full payment -> paid', r.json)
  r = await supplier.call(`/api/wholesale-orders/${wsOrderId}/payments`, { method: 'POST', body: JSON.stringify({ amount: 0, recordType: 'disputed', notes: 'test dispute' }) })
  assert(r.json.paymentStatus === 'disputed', 'dispute recorded independently', r.json)

  console.log('- 8. Tenancy isolation -')
  const otherShop = client()
  await otherShop.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'shop1@opticshub.jo', password: 'Demo1234!' }) })
  r = await otherShop.call(`/api/wholesale-orders/${wsOrderId}`)
  assert(r.status === 403, 'cross-tenant order access blocked', r.json)
  r = await otherShop.call(`/api/wholesale-orders/${wsOrderId}/status`, { method: 'POST', body: JSON.stringify({ toStatus: 'cancelled' }) })
  assert(r.status === 403, 'cross-tenant status change blocked', r.json)

  console.log('- 9. B2C checkout -')
  r = await customer.call('/api/products?limit=5')
  const ammanItem = r.json.items.find((i: any) => i.shop.slug === 'amman-optics')
  const irbidItem = r.json.items.find((i: any) => i.shop.slug === 'irbid-vision')
  r = await customer.call('/api/checkout', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Test Buyer', customerPhone: '+962791231234', customerEmail: 'test@test.jo',
      customerCity: 'Amman', customerAddress: 'Test Street 1', paymentMethod: 'cod',
      groups: [
        { businessId: ammanItem.shop.id, zoneId: null, items: [{ listingId: ammanItem.id, qty: 2 }] },
        { businessId: irbidItem.shop.id, zoneId: null, items: [{ listingId: irbidItem.id, qty: 1 }] },
      ],
    }),
  })
  assert(r.status === 200 && r.json.orders.length === 2, 'multi-shop cart split into 2 orders', r.json)
  const ammanOrder = r.json.orders.find((o: any) => o.businessName === 'Amman Optics')
  assert(ammanOrder.commission > 0, 'commission computed and snapshotted', ammanOrder)

  r = await customer.call('/api/products?shop=amman-optics')
  const after = r.json.items.find((i: any) => i.id === ammanItem.id)
  assert(after.stock === ammanItem.stock - 2, 'stock decremented safely', { before: ammanItem.stock, after: after.stock })

  r = await customer.call('/api/checkout', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Test', customerPhone: '1', customerAddress: 'x', paymentMethod: 'cod',
      groups: [{ businessId: ammanItem.shop.id, zoneId: null, items: [{ listingId: ammanItem.id, qty: 999999 }] }],
    }),
  })
  assert(r.status === 409 && r.json.error === 'INSUFFICIENT_STOCK', 'oversell rejected', r.json)

  console.log('- 10. Shop order management -')
  const ammanOwner = client()
  await ammanOwner.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'shop1@opticshub.jo', password: 'Demo1234!' }) })
  r = await ammanOwner.call('/api/retail-orders?scope=shop')
  const pendingOrder = r.json.items.find((o: any) => o.customerName === 'Test Buyer')
  assert(!!pendingOrder, 'shop sees its incoming order')
  r = await ammanOwner.call(`/api/retail-orders/${pendingOrder.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'confirmed' }) })
  assert(r.status === 200, 'shop confirms order', r.json)
  r = await ammanOwner.call(`/api/retail-orders/${pendingOrder.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'delivered' }) })
  assert(r.status === 400, 'skip transition blocked (confirmed to delivered)', r.json)
  r = await ammanOwner.call(`/api/retail-orders/${pendingOrder.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'shipped', trackingNumber: 'JD-TEST-1' }) })
  assert(r.status === 200, 'ship + tracking', r.json)

  console.log('- 11. Reviews -')
  r = await ammanOwner.call(`/api/retail-orders/${pendingOrder.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'delivered' }) })
  assert(r.status === 200, 'delivered')
  // Idempotency: remove any review left by a previous smoke run so the
  // unique-review-per-listing constraint does not fail re-runs.
  const dbx = new PrismaClient()
  await dbx.review.deleteMany({ where: { customer: { email: 'customer@opticshub.jo' }, retailListingId: ammanItem.id } })
  await dbx.$disconnect()
  r = await customer.call('/api/reviews', { method: 'POST', body: JSON.stringify({ retailListingId: ammanItem.id, businessId: ammanItem.shop.id, rating: 5, title: 'Smoke test', comment: 'Great' }) })
  assert(r.status === 200 && r.json.isVerifiedPurchase === true && r.json.isApproved === true, 'verified purchase review auto-approved', r.json)

  console.log('- 12. Admin -')
  const admin = client()
  await admin.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@opticshub.jo', password: 'Demo1234!' }) })
  r = await admin.call('/api/admin/stats')
  assert(r.status === 200 && r.json.totalBusinesses >= 5, 'admin stats', { totalBusinesses: r.json?.totalBusinesses })
  r = await admin.call('/api/admin/audit-logs?limit=10')
  assert(r.json.items.length > 0, `audit logs captured (${r.json.items.length})`)

  r = await admin.call('/api/admin/businesses')
  const zarqa = r.json.items.find((b: any) => b.slug === 'zarqa-optical')
  assert(!!zarqa, 'zarqa found in admin list')
  r = await admin.call(`/api/admin/businesses/${zarqa.id}`, { method: 'PATCH', body: JSON.stringify({ verificationStatus: 'approved', notes: 'Smoke test approval' }) })
  assert(r.status === 200, 'admin verifies zarqa', r.json)
  r = await pendingShop.call('/api/wholesale-offers')
  assert(r.json.gated === null, 'zarqa can now browse wholesale after verification', r.json)
  r = await admin.call(`/api/admin/businesses/${zarqa.id}`, { method: 'PATCH', body: JSON.stringify({ verificationStatus: 'pending' }) })
  assert(r.status === 200, 'revert zarqa to pending for demo')

  r = await customer.call('/api/admin/stats')
  assert(r.status === 403, 'non-admin blocked from admin API')

  console.log(`\n${checks - failures}/${checks} checks passed`)
  if (failures > 0) {
    process.exit(1)
  }
}

main().catch((e) => {
  console.error('SMOKE TEST CRASHED', e)
  process.exit(1)
})
