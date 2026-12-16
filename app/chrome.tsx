'use client'

import { LanguageSwitch, useLocale } from './locale'
import Link from 'next/link'
import { ArrowUpRight, Github, KeyRound } from 'lucide-react'
import { reference } from './data'

export function Brand() {
  const { t } = useLocale()
  return (
    <Link className="brand" href="/" aria-label={t('Cesium Geospatial 首页', 'Cesium Geospatial home')}>
      <svg
        width="39"
        height="39"
        viewBox="0 0 40 40"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <g transform="rotate(-27 20 20)">
          <circle cx="20" cy="20" r="13.8" />
          <ellipse cx="20" cy="20" rx="20.6" ry="6.1" />
          <path d="M8.2 12.9C12 9.3 28 9.3 31.8 12.9M8.2 27.1C12 30.7 28 30.7 31.8 27.1" />
          <circle cx="36.7" cy="16.5" r="1.9" fill="currentColor" />
        </g>
      </svg>
      Cesium Geospatial
    </Link>
  )
}

export function Header({ docs = false, sdk = false, scrolled = false, missing = false }: {
  missing?: boolean
  docs?: boolean
  sdk?: boolean
  scrolled?: boolean
}) {
  const { t } = useLocale()
  const home = !docs && !sdk && !missing
  return (
    <header className={`top${home ? ' overlay' : ''}${!home || scrolled ? ' paper' : ''}`}>
      <div className="wrap topline">
        <Brand />
        <nav aria-label={t('主导航', 'Main navigation')}>
          <Link href="/#examples" aria-current={home ? 'page' : undefined}>
            {t('案例库', 'Gallery')}
          </Link>
          <Link href="/sdk" aria-current={sdk ? 'page' : undefined}>
            {t('SDK 文档', 'SDK Docs')}
          </Link>
          <Link href="/docs" aria-current={docs ? 'page' : undefined}>
            {t('使用指南', 'Guide')}
          </Link>
          <Link href="/docs#keys" aria-label={t('访问凭证', 'Access token')} className="key-link" title={t('访问凭证', 'Access token')}>
            <KeyRound size={17} />
            <span>{t('访问凭证', 'Access token')}</span>
          </Link>
          <a
            className="reference"
            href={reference}
            target="_blank"
            rel="noreferrer"
            title={t('GitHub · three-geospatial 参考项目', 'GitHub · three-geospatial upstream project')}
          >
            <Github size={19} />
            <span>{t('参考项目', 'Upstream')}</span>
            <ArrowUpRight size={15} />
          </a>
          <LanguageSwitch />
        </nav>
      </div>
    </header>
  )
}
export function Footer() {
  const { t } = useLocale()
  return (
    <footer className="site-footer">
      <div className="wrap">
        <Brand />
        <div>
          <Link href="/sdk">{t('SDK 文档', 'SDK Docs')}</Link>{'　'}
          {t('渲染算法与部分封面参考', 'Rendering algorithms and selected covers from')}{' '}
          <a href={reference} target="_blank" rel="noreferrer">
            three-geospatial
          </a>
          　<Link href="/docs#credits">{t('资源与署名', 'Credits')}</Link>
        </div>
      </div>
    </footer>
  )
}
