'use client'

import Link from 'next/link'
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, ExternalLink, Github, KeyRound } from 'lucide-react'
import { LanguageSwitch, PageInfo, useLocale } from '../locale'
import { catalog, type Example } from '../data'
import Scene from './[slug]/scene'
import CaseCode from './case-code'

type Props = { item: Example; sdk: boolean; code: string; codeEn: string }

export function CaseViewer({ item, sdk, code, codeEn }: Props) {
  const { t } = useLocale()
  const { slug } = item
  const mode = sdk ? 'sdk' : 'source'
  const title = t(item.title, item.titleEn)
  const version = sdk ? t('SDK 案例', 'SDK example') : t('源码案例', 'Source example')
  const base = sdk ? '/sdk/examples/' : '/examples/'
  const prev = catalog[(item.id + catalog.length - 2) % catalog.length]
  const next = catalog[item.id % catalog.length]
  const filename = item.slug + '.ts'
  return (
    <main className="viewer-page" data-mode={mode}>
      <PageInfo title={title + ' · ' + version + ' · Cesium Geospatial'} />
      <header className="viewer-bar">
        <Link href="/#examples" className="close-scene" aria-label={t('返回案例库', 'Back to gallery')} title={t('返回案例库', 'Back to gallery')}>
          <ArrowLeft size={18} />
          <span>{t('案例库', 'Gallery')}</span>
        </Link>
        <div className="scene-title">
          <b>{item.slug.slice(0, 2)}</b>
          <h1>{title}</h1>
        </div>
        <nav className="case-modes" aria-label={t('案例版本', 'Example version')}>
          <Link href={'/examples/' + slug} aria-current={!sdk ? 'page' : undefined}>{t('源码案例', 'Source')}</Link>
          <Link href={'/sdk/examples/' + slug} aria-current={sdk ? 'page' : undefined}>{t('SDK 案例', 'SDK')}</Link>
        </nav>
        <nav className="case-tools" aria-label={t('案例导航与代码', 'Example navigation and code')}>
          <Link href={base + prev.slug} title={t(prev.title, prev.titleEn)} aria-label={t('上一例 ', 'Previous example · ') + t(prev.title, prev.titleEn)}>
            <ChevronLeft size={18} />
          </Link>
          <Link href={base + next.slug} title={t(next.title, next.titleEn)} aria-label={t('下一例 ', 'Next example · ') + t(next.title, next.titleEn)}>
            <ChevronRight size={18} />
          </Link>
          {item.online && (
            <Link href="/docs#keys" title={t('访问凭证', 'Access token')} aria-label={t('访问凭证', 'Access token')}>
              <KeyRound size={16} />
            </Link>
          )}
          <Link href={'/sdk?case=' + slug + '#examples'} aria-label={t('SDK 接入文档', 'SDK integration guide')} title={t('SDK 接入文档', 'SDK integration guide')}>
            <BookOpen size={17} />
            <span>{t('SDK 文档', 'SDK Docs')}</span>
          </Link>
          {!sdk && (
            <a href={item.source} target="_blank" rel="noreferrer" title={t('上游参考源码', 'Upstream source')} aria-label={t('上游参考源码', 'Upstream source')}>
              <ExternalLink size={16} />
              <span>{t('上游参考', 'Upstream')}</span>
            </a>
          )}
          <CaseCode key={mode + slug} filename={filename} code={t(code, codeEn)} sdk={sdk} />
          <a href={sdk ? item.sdkSource : item.projectSource} target="_blank" rel="noreferrer"
            title={t('在 GitHub 查看 ' + filename, 'View ' + filename + ' on GitHub')} aria-label={t('在 GitHub 查看 ' + filename, 'View ' + filename + ' on GitHub')}>
            <Github size={18} />
            <span>{t('GitHub 源码', 'GitHub')}</span>
          </a>
          <LanguageSwitch />
        </nav>
      </header>
      <Scene key={mode + slug} item={item} sdk={sdk} />
    </main>
  )
}
