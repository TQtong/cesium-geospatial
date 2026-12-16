import { readFile } from 'node:fs/promises'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, ExternalLink, Github, KeyRound } from 'lucide-react'
import { catalog, caseDirs } from '../data'
import Scene from './[slug]/scene'
import CaseCode from './case-code'
import './[slug]/scene.css'

export type CaseRoute = { params: Promise<{ slug: string }> }
type Mode = keyof typeof caseDirs

export function caseParams() {
  return catalog.map(({ slug }) => ({ slug }))
}

export function caseMetadata(slug: string, mode: Mode) {
  const item = catalog.find(s => s.slug === slug)
  return { title: item && item.title + (mode === 'sdk' ? ' · SDK 案例' : ' · 源码案例') }
}

export async function ExampleView({ slug, mode }: { slug: string; mode: Mode }) {
  const item = catalog.find(s => s.slug === slug)
  if (!item) notFound()
  const sdk = mode === 'sdk'
  const base = sdk ? '/sdk/examples/' : '/examples/'
  const prev = catalog[(item.id + catalog.length - 2) % catalog.length]
  const next = catalog[item.id % catalog.length]
  const filename = item.slug + '.ts'
  const code = await readFile(caseDirs[mode] + '/' + filename, 'utf8')
  return (
    <main className="viewer-page" data-mode={mode}>
      <header className="viewer-bar">
        <Link href="/#examples" className="close-scene" aria-label="返回案例库" title="返回案例库">
          <ArrowLeft size={18} />
          <span>案例库</span>
        </Link>
        <div className="scene-title">
          <b>{item.slug.slice(0, 2)}</b>
          <h1>{item.title}</h1>
        </div>
        <nav className="case-modes" aria-label="案例版本">
          <Link href={'/examples/' + slug} aria-current={!sdk ? 'page' : undefined}>源码案例</Link>
          <Link href={'/sdk/examples/' + slug} aria-current={sdk ? 'page' : undefined}>SDK 案例</Link>
        </nav>
        <nav className="case-tools" aria-label="案例导航与代码">
          <Link href={base + prev.slug} title={prev.title} aria-label={'上一例 ' + prev.title}>
            <ChevronLeft size={18} />
          </Link>
          <Link href={base + next.slug} title={next.title} aria-label={'下一例 ' + next.title}>
            <ChevronRight size={18} />
          </Link>
          {item.online && (
            <Link href="/docs#keys" title="访问凭证" aria-label="访问凭证">
              <KeyRound size={16} />
            </Link>
          )}
          <Link href={'/sdk?case=' + slug + '#examples'} aria-label="SDK 接入文档" title="SDK 接入文档">
            <BookOpen size={17} />
            <span>SDK 文档</span>
          </Link>
          {!sdk && (
            <a href={item.source} target="_blank" rel="noreferrer" title="上游参考源码" aria-label="上游参考源码">
              <ExternalLink size={16} />
              <span>上游参考</span>
            </a>
          )}
          <CaseCode key={mode + slug} filename={filename} code={code} sdk={sdk} />
          <a href={sdk ? item.sdkSource : item.projectSource} target="_blank" rel="noreferrer"
            title={'在 GitHub 查看 ' + filename} aria-label={'在 GitHub 查看 ' + filename}>
            <Github size={18} />
            <span>GitHub 源码</span>
          </a>
        </nav>
      </header>
      <Scene key={mode + slug} item={item} sdk={sdk} />
    </main>
  )
}
