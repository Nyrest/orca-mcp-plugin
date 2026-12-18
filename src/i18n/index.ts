import type { Catalog, Locale } from './types'
import en from './locales/en'
import zh from './locales/zh'
import zhHant from './locales/zh-Hant'
import ja from './locales/ja'
import ko from './locales/ko'
import es from './locales/es'
import fr from './locales/fr'
import de from './locales/de'
import pt from './locales/pt'
import ru from './locales/ru'
import tr from './locales/tr'

export * from './types'
export * from './resolve'

export const catalogs: Record<Locale, Catalog> = { en, zh, 'zh-Hant': zhHant, ja, ko, es, fr, de, pt, ru, tr }
