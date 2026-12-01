import { cookies } from 'next/headers'
import { LOCALE_COOKIE, DEFAULT_LOCALE, translate, type Locale, type DictKey } from './dictionaries'

export * from './dictionaries'

/** Server-side i18n — reads the locale cookie. */
export async function getI18n() {
  const store = await cookies()
  const locale = ((store.get(LOCALE_COOKIE)?.value as Locale) || DEFAULT_LOCALE) as Locale
  return {
    locale,
    dir: (locale === 'ar' ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    t: (key: DictKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
  }
}
