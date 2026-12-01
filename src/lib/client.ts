'use client'

/** Tiny JSON API client for client components. */
export async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  let payload: unknown = null
  try {
    payload = await res.json()
  } catch {
    payload = null
  }
  if (!res.ok) {
    const err = (payload as { error?: string })?.error || `HTTP_${res.status}`
    throw new Error(err)
  }
  return payload as T
}
