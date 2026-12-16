'use client'

import { Languages } from 'lucide-react'
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export type Locale = 'zh-CN' | 'en'
const storageKey = 'cesium-geospatial.locale'
const LocaleContext = createContext<{ locale: Locale; toggle: () => void }>({
  locale: 'zh-CN', toggle: () => {}
})

export function LocaleProvider({ children }: { children: ReactNode }) {
  // Static exports and the initial hydration must use the same language.
  const [locale, setLocale] = useState<Locale>('zh-CN')
  const anchor = useRef<Element | null>(null)

  useLayoutEffect(() => {
    document.documentElement.lang = locale
    anchor.current?.scrollIntoView()
    anchor.current = null
  }, [locale])

  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(storageKey) === 'en') {
        anchor.current = document.querySelector(':target')
        setLocale('en')
      }
    } catch {
      // The toggle still works in memory if browser storage is disabled.
    }
  }, [])

  function toggle() {
    const next = locale === 'en' ? 'zh-CN' : 'en'
    // Keep an API deep link in view when translated tables change height.
    const target = document.querySelector(':target')
    if (target) {
      const { top, bottom } = target.getBoundingClientRect()
      if (top >= 0 && bottom > 0 && top < innerHeight) anchor.current = target
    }
    setLocale(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {}
  }

  return <LocaleContext.Provider value={{ locale, toggle }}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const { locale, toggle } = useContext(LocaleContext)
  const en = locale === 'en'
  return { locale, en, toggle, t: (zh: string, english: string) => en ? english : zh }
}

export function LanguageSwitch() {
  const { en, t, toggle } = useLocale()
  const label = t('切换到英文', 'Switch to Chinese')
  return (
    <button type="button" className="language-switch" title={label} aria-label={label} onClick={toggle}>
      <Languages size={17} aria-hidden />
      <span lang={en ? 'zh-CN' : 'en'}>{en ? '中文' : 'EN'}</span>
    </button>
  )
}

// React hoists these tags into the head, including in the static HTML.
export function PageInfo({ title, description }: { title: string; description?: string }) {
  const { t } = useLocale()
  const content = description ?? t(
    '使用 cesium-geospatial SDK 为 CesiumJS Viewer 添加大气、星空和体积云。查看 SDK 文档和 33 个交互式渲染案例。',
    'Add atmosphere, stars and volumetric clouds to a CesiumJS Viewer. Explore the SDK documentation and 33 interactive examples.'
  )
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={content} />
    </>
  )
}
