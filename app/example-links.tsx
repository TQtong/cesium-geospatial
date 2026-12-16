import Link from 'next/link'
import { ArrowUpRight, Github, Play } from 'lucide-react'
import type { Example } from './data'

type LinkedExample = Pick<Example, 'slug' | 'title' | 'projectSource' | 'sdkSource'>

export function ExampleLinks({ item, compact = false }: { item: LinkedExample; compact?: boolean }) {
  const versions = [
    { label: '源码案例', href: '/examples/' + item.slug, source: item.projectSource },
    { label: 'SDK 案例', href: '/sdk/examples/' + item.slug, source: item.sdkSource }
  ]
  return (
    <div className="example-links">
      {versions.map(({ label, href, source }) => (
        <div className="example-pair" key={href}>
          <Link href={href} prefetch={false} className="example-run" aria-label={'运行' + label + ' · ' + item.title}>
            <Play size={14} fill="currentColor" aria-hidden />
            {label}
          </Link>
          <a
            href={source}
            target="_blank"
            rel="noreferrer"
            className="example-file"
            title={'在 GitHub 查看' + label + '文件 ' + item.slug + '.ts'}
            aria-label={label + '的 GitHub 源码 · ' + item.title}
          >
            {compact ? <Github size={17} aria-hidden /> : <>GitHub <ArrowUpRight size={14} aria-hidden /></>}
          </a>
        </div>
      ))}
    </div>
  )
}
