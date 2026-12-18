import { LOCALES, type Locale, type Plural } from './types'

function supported(tag: string): Locale | undefined {
  const [language, second] = tag.trim().toLowerCase().split(/[-_]/)
  if (language === 'zh') return ['hant', 'tw', 'hk', 'mo'].includes(second) ? 'zh-Hant' : 'zh'
  return LOCALES.find((locale) => locale === language)
}

export function resolveLocale(tag: string | undefined | null): Locale {
  return supported(tag ?? '') ?? 'en'
}

export function negotiate(acceptLanguage: string | undefined): Locale {
  let selected: Locale = 'en'
  let best = 0
  for (const entry of (acceptLanguage ?? '').slice(0, 512).split(',', 20)) {
    const match = /^([a-z]+(?:[-_][a-z0-9]+)*)(?:\s*;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(
      entry.trim(),
    )
    if (!match) continue
    const locale = supported(match[1])
    const quality = Number(match[2] ?? 1)
    // Keep the first supported language on ties.
    if (locale && quality > best) {
      selected = locale
      best = quality
    }
  }
  return selected
}

export function plural(p: Plural, n: number, locale: Locale): string {
  const category = new Intl.PluralRules(locale).select(n)
  return (p[category] ?? p.other).replaceAll('{n}', String(n))
}

export function format(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (match, key) => (Object.hasOwn(vars, key) ? String(vars[key]) : match))
}
