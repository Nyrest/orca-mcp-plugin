import type en from './locales/en'

export const LOCALES = ['en', 'zh', 'zh-Hant', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru', 'tr'] as const
export type Locale = (typeof LOCALES)[number]

export type Plural = {
  zero?: string
  one?: string
  two?: string
  few?: string
  many?: string
  other: string
}

type Strings<T> = T extends string ? string : T extends Plural ? Plural : { [K in keyof T]: Strings<T[K]> }
export type PanelStrings = Strings<typeof en.panel>
export type AuthStrings = Strings<typeof en.auth>
export type Catalog = { panel: PanelStrings; auth: AuthStrings }
