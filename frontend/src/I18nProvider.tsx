import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { HT_MONTHS, I18nContext, initialLang, NUMBER_LOCALE, type I18n } from './i18n.ts'
import { MESSAGES, type Lang } from './messages.ts'

function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem('lang', lang)
    } catch {
      // Not remembering the choice is fine.
    }
    // Keep ?lang= only when it was already there, so shared links keep working.
    const url = new URL(window.location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', lang)
      window.history.replaceState(null, '', url)
    }
  }, [lang])

  const value = useMemo<I18n>(() => {
    const locale = NUMBER_LOCALE[lang]
    return {
      lang,
      setLang,
      t: MESSAGES[lang],
      num: (n, digits) =>
        n.toLocaleString(locale, digits === undefined ? {} : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
      date: (iso) => {
        const [y, m, d] = iso.split('-').map(Number)
        if (lang === 'ht') return `${d} ${HT_MONTHS[m - 1]} ${y}`
        // Noon UTC, so no time zone moves it to another day.
        return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString(locale, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'UTC',
        })
      },
    }
  }, [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export default I18nProvider
