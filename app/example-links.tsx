'use client'

import { useLocale } from './locale'
import Link from 'next/link'
import { ArrowUpRight, Github, Play } from 'lucide-react'
import type { Example } from './data'

type LinkedExample = Pick<Example, 'slug' | 'title' | 'titleEn' | 'projectSource' | 'sdkSource'>

export function ExampleLinks({ item, compact = false }: { item: LinkedExample; compact?: boolean }) {
  const { t } = useLocale()
  const title = t(item.title, item.titleEn)
  const versions = [
    { label: t('源码案例', 'Source'), href: '/examples/' + item.slug, source: item.projectSource },
    { label: t('SDK 案例', 'SDK'), href: '/sdk/examples/' + item.slug, source: item.sdkSource }
  ]
  return (
    <div className="example-links">
      {versions.map(({ label, href, source }) => (
        <div className="example-pair" key={href}>
          <Link href={href} prefetch={false} className="example-run" aria-label={t('运行', 'Run ') + label + ' · ' + title}>
            <Play size={14} fill="currentColor" aria-hidden />
            {label}
          </Link>
          <a
            href={source}
            target="_blank"
            rel="noreferrer"
            className="example-file"
            title={t('在 GitHub 查看' + label + '文件 ', 'View ' + label + ' on GitHub · ') + item.slug + '.ts'}
            aria-label={label + t('的 GitHub 源码 · ', ' on GitHub · ') + title}
          >
            {compact ? <Github size={17} aria-hidden /> : <>GitHub <ArrowUpRight size={14} aria-hidden /></>}
          </a>
        </div>
      ))}
    </div>
  )
}
