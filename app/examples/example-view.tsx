import { readFile } from 'node:fs/promises'
import { notFound } from 'next/navigation'
import { catalog, caseDirs } from '../data'
import { englishCode } from './english-code'
import { CaseViewer } from './case-viewer'
import './[slug]/scene.css'

export type CaseRoute = { params: Promise<{ slug: string }> }
type Mode = keyof typeof caseDirs

export function caseParams() {
  return catalog.map(({ slug }) => ({ slug }))
}

export async function ExampleView({ slug, mode }: { slug: string; mode: Mode }) {
  const item = catalog.find(s => s.slug === slug)
  if (!item) notFound()
  const code = await readFile(caseDirs[mode] + '/' + slug + '.ts', 'utf8')
  return <CaseViewer item={item} sdk={mode === 'sdk'} code={code} codeEn={englishCode(code)} />
}
