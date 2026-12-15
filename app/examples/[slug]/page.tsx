import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, CodeXml, KeyRound } from 'lucide-react'
import { catalog } from '../../data'
import Scene from './scene'
import './scene.css'

export function generateStaticParams() {
  return catalog.map(({ slug }) => ({ slug }))
}
export const dynamicParams = false
type Route = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: Route) {
  const { slug } = await params
  return { title: catalog.find((s) => s.slug === slug)?.title }
}
export default async function ExamplePage({ params }: Route) {
  const { slug } = await params
  const item = catalog.find((s) => s.slug === slug)
  if (!item) notFound()
  const prev = catalog[(item.id + catalog.length - 2) % catalog.length]
  const next = catalog[item.id % catalog.length]
  return (
    <main className="viewer-page">
      <header className="viewer-bar">
        <Link href="/#examples" className="close-scene" title="返回案例库">
          <ArrowLeft size={18} />
          <span>案例库</span>
        </Link>
        <div className="scene-title">
          <b>{item.slug.slice(0, 2)}</b>
          <h1>{item.title}</h1>
        </div>
        <nav>
          <Link href={'/examples/' + prev.slug} title={prev.title} aria-label={'上一例 ' + prev.title}>
            <ChevronLeft size={18} />
          </Link>
          <Link href={'/examples/' + next.slug} title={next.title} aria-label={'下一例 ' + next.title}>
            <ChevronRight size={18} />
          </Link>
          {item.online && (
            <Link href="/docs#keys" title="访问凭证" aria-label="访问凭证">
              <KeyRound size={16} />
            </Link>
          )}
          <Link href={'/sdk?case=' + item.slug + '#examples'} aria-label="SDK 接入代码" title="SDK 接入代码">
            <BookOpen size={17} />
            <span>SDK 接入</span>
          </Link>
          <a href={item.source} target="_blank" rel="noreferrer" title="参考源码">
            <CodeXml size={18} />
            <span>参考源码</span>
          </a>
        </nav>
      </header>
      <Scene key={slug} item={item} />
    </main>
  )
}
