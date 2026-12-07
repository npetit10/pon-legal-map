import { createContext, useContext } from 'react'
import { LANGS, type Lang, type Messages } from './messages.ts'

// Intl has no Haitian Creole number formats; French ones match common Haitian usage.
export const NUMBER_LOCALE: Record<Lang, string> = { en: 'en-US', ht: 'fr-HT', fr: 'fr-FR' }
export const HT_MONTHS = [
  'janvye', 'fevriye', 'mas', 'avril', 'me', 'jen',
  'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm',
] // prettier-ignore

export function isLang(value: string | null | undefined): value is Lang {
  return LANGS.some((l) => l.code === value)
}

export function initialLang(): Lang {
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (isLang(fromUrl)) return fromUrl
  try {
    const saved = localStorage.getItem('lang')
    if (isLang(saved)) return saved
  } catch {
    // Storage can be blocked; fall through to the browser's language.
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split('-')[0]
    if (isLang(base)) return base
  }
  return 'en'
}

export type I18n = {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Messages
  /** A number in the reader's format, with `digits` decimal places if given. */
  num: (n: number, digits?: number) => string
  /** A YYYY-MM-DD date written out, as in "December 6, 2026". */
  date: (iso: string) => string
}

export const I18nContext = createContext<I18n | null>(null)

export function useI18n() {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n needs an I18nProvider')
  return value
}
