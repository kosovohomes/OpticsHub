/** Shared formatting helpers (JOD uses 3 decimal places — fils). */

export function jod(n: number | null | undefined): string {
  const v = typeof n === 'number' ? n : 0
  return `${v.toFixed(3)} JOD`
}

export function num(n: number | null | undefined, digits = 0): string {
  return (n ?? 0).toFixed(digits)
}

export function dateStr(d: Date | string | null | undefined): string {
  if (!d) return '—'
  const date = typeof d === 'string' ? new Date(d) : d
  return date.toISOString().slice(0, 10)
}

export function dateTimeStr(d: Date | string | null | undefined): string {
  if (!d) return '—'
  const date = typeof d === 'string' ? new Date(d) : d
  return date.toISOString().slice(0, 16).replace('T', ' ')
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function whatsappLink(phone: string, text?: string): string {
  const digits = phone.replace(/[^\d]/g, '')
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
