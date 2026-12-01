/**
 * OpticsHub Jordan — Permission model.
 * Roles: owner | manager | staff (+ platformRole admin/support on User).
 * Role defaults + per-membership JSON grants.
 */
export const PERMISSION_KEYS = [
  'retail.products',
  'retail.orders',
  'retail.shipping',
  'wholesale.buy',
  'wholesale.offers',
  'wholesale.orders',
  'wholesale.payments',
  'commissions.view',
  'settings.manage',
  'team.manage',
] as const
export type PermissionKey = (typeof PERMISSION_KEYS)[number]

export const ALL_PERMISSIONS: PermissionKey[] = [...PERMISSION_KEYS]

export const ROLE_DEFAULTS: Record<string, PermissionKey[]> = {
  owner: ALL_PERMISSIONS,
  manager: [
    'retail.products', 'retail.orders', 'retail.shipping',
    'wholesale.buy', 'wholesale.offers', 'wholesale.orders', 'wholesale.payments',
    'commissions.view',
  ],
  staff: [],
}

export type MembershipLike = { role: string; permissions: unknown }

export function can(membership: MembershipLike, key: PermissionKey): boolean {
  if (membership.role === 'owner') return true
  const defaults = ROLE_DEFAULTS[membership.role] || []
  if (defaults.includes(key)) return true
  const extra = (membership.permissions && typeof membership.permissions === 'object')
    ? (membership.permissions as Record<string, unknown>)
    : {}
  return extra[key] === true
}

export function hasAny(membership: MembershipLike, keys: PermissionKey[]): boolean {
  return keys.some((k) => can(membership, k))
}

export function capabilitiesOf(business: { capabilities: { capability: string; isActive: boolean }[] }): string[] {
  return business.capabilities.filter((c) => c.isActive).map((c) => c.capability)
}
