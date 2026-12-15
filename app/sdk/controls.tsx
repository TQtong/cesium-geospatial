'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, Copy, Terminal } from 'lucide-react'
import type { Example } from '../data'
import styles from './sdk.module.css'

// Only highlight the tokens used by these snippets. Copy the original text verbatim.
function highlight(source: string) {
  return source.split(/('[^'\n]*'|\b(?:await|import|from|const|if|new|throw|export|default|function|return|true|false)\b|\b\d+(?:\.\d+)?\b)/g)
    .map((part, i) => {
      if (i % 2 === 0) return part
      const color = part.startsWith("'") ? styles.string : /^\d/.test(part) ? styles.number : styles.keyword
      return <span key={i} className={color}>{part}</span>
    })
}

type CodeProps = { children: string; label: string; shell?: boolean; image?: string }

export function CodeBlock({ children, label, shell, image }: CodeProps) {
  const code = useRef<HTMLElement>(null)
  const [state, setState] = useState('复制')
  useEffect(() => {
    if (state === '复制') return
    const reset = window.setTimeout(() => setState('复制'), 2400)
    return () => window.clearTimeout(reset)
  }, [state])
  async function copy() {
    try {
      await navigator.clipboard.writeText(children)
      setState('已复制')
    } catch {
      if (code.current) window.getSelection()?.selectAllChildren(code.current)
      setState('请手动复制')
    }
  }
  return (
    <figure
      className={shell ? styles.terminal : styles.snippet}
      style={image ? { backgroundImage: `linear-gradient(90deg, #131f34 38%, #131f34cc 62%, #131f3426), url("${image}")` } : undefined}
    >
      <figcaption>
        <span>{shell && <Terminal size={16} aria-hidden />}{label}</span>
        <button type="button" onClick={copy} aria-live="polite">
          {state === '已复制' ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
          {state}
        </button>
      </figcaption>
      <pre tabIndex={0}><code ref={code}>{shell ? children : highlight(children)}</code></pre>
    </figure>
  )
}

type GuideExample = Pick<Example, 'slug' | 'title' | 'online' | 'hasClouds'>

function exampleCode(item: GuideExample) {
  const credentials = item.online ? `
const { Ion } = await import('cesium')
const token = window.prompt('输入受站点和资产限制的 Cesium ion 浏览器令牌')?.trim()
if (!token) throw new Error('此案例需要 Cesium ion 令牌')
Ion.defaultAccessToken = token
` : ''
  return `import 'cesium/Build/Cesium/Widgets/widgets.css'

window.CESIUM_BASE_URL = '/cesium/'
${credentials}const { createCaseController, scenarios } =
  await import('cesium-geospatial/examples')
const scenario = scenarios.find(item => item.caseId === '${item.slug}')
if (!scenario) throw new Error('未找到案例')

const host = document.createElement('div')
host.style.height = '80vh'
document.body.append(host)

const controller = createCaseController(host, { scenario })
const unsubscribe = controller.subscribe(() => {
  const { state, errorMessage } = controller.getSnapshot()
  if (state === 'error') console.error(errorMessage)
})

export function dispose() {
  unsubscribe()
  controller.destroy()
  host.remove()
}`
}

export function ExamplePicker({ examples }: { examples: GuideExample[] }) {
  const slug = useSearchParams().get('case')
  const item = examples.find(example => example.slug === slug)
    ?? examples.find(example => example.slug === '18-stars-basic')!
  function selectCase(value: string) {
    const url = new URL(window.location.href)
    url.searchParams.set('case', value)
    url.hash = 'examples'
    window.history.replaceState(null, '', url)
  }
  return (
    <>
      <div className={styles.picker}>
        <label htmlFor="case-picker">选择案例</label>
        <select id="case-picker" value={item.slug} onChange={event => selectCase(event.target.value)}>
          {examples.map(({ slug, title }) => (
            <option key={slug} value={slug}>{slug.slice(0, 2)}　{title}</option>
          ))}
        </select>
        <Link href={'/examples/' + item.slug} prefetch={false}>
          运行案例 <ArrowUpRight size={16} aria-hidden />
        </Link>
      </div>
      <p className={styles.requirements} aria-live="polite">
        {item.online ? (
          <>
            需要<Link href="/docs#keys">Cesium ion 浏览器令牌</Link>，仅允许你的站点读取
            {item.online === 'terrain' ? '全球地形（资产 1）' : 'Google 实景三维瓦片（资产 2275207）'}。
          </>
        ) : '无需 Cesium ion 令牌。'}
        {item.hasClouds && <>使用前请确认<a href="#clouds">NVIDIA STBN 许可</a>。</>}
      </p>
      <CodeBlock label="main.js" key={item.slug}>{exampleCode(item)}</CodeBlock>
    </>
  )
}
