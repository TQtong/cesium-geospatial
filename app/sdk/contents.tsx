'use client'

import { useLocale } from '../locale'
import { sdkEnglish, sdkTranslator } from './translation'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { groups, memberScope, rowId, typeLinks } from './reference-data'
import styles from './sdk.module.css'

const resourceLinks = [
  { id: 'parameters', title: '调整大气与时间' },
  { id: 'clouds', title: '启用和隐藏云层' },
  { id: 'lifecycle', title: '销毁与取消' },
  { id: 'examples', title: '运行独立案例' },
  { id: 'react', title: 'React 控制面板' },
  { id: 'assets', title: '资源自托管' },
  { id: 'faq', title: '常见问题' }
]

const menu = [
  { title: 'SDK 文档', sections: [{ id: 'quickstart', title: '快速接入' }] },
  ...groups,
  { title: '操作指南', sections: resourceLinks }
]
const chapters = menu.flatMap(group => group.sections.map(({ id, title }) => ({ id, title })))
const aliases = (id: string) => Object.keys(typeLinks).filter(name => typeLinks[name] === id)
const index = chapters.map(({ id, title }) => {
  const types = aliases(id)
  return { id, title, context: types[0] ?? '章节', words: [title, sdkEnglish(title), ...types].join(' ').toLowerCase(), field: false }
})
for (const group of groups) {
  for (const section of group.sections) {
    const scope = memberScope(section)
    const types = aliases(section.id)
    for (const row of section.rows) {
      const id = rowId(section.id, row[0])
      const assets = ['assetBaseUrl', 'stbnUrl', 'clutBaseUrl'].includes(row[0]) ? 'GeospatialAssetOptions' : ''
      index.push({
        id, title: row[0], context: section.title,
        words: [scope, section.title, sdkEnglish(section.title), ...types, ...aliases(id), assets,
          ...row, ...row.map(value => value && sdkEnglish(value))].join(' ').toLowerCase(),
        field: !section.kind || section.kind === 'fields'
      })
    }
  }
}

function search(query: string) {
  const terms = query.toLowerCase().replace(/\[\d+\]/g, '').split(/[.\s()[\]]+/).filter(Boolean)
  if (!terms.length) return []
  const name = terms.at(-1)!
  const relevance = (entry: typeof index[number]) => {
    const candidate = entry.title.toLowerCase()
    if (candidate === name || entry.context.toLowerCase() === name) return 0
    if (candidate.startsWith(name)) return 1
    if (candidate.includes(name)) return 2
    return entry.field ? 3 : 4
  }
  return index.filter(entry => terms.every(term => entry.words.includes(term)))
    .sort((a, b) => relevance(a) - relevance(b))
}

export function Contents() {
  const { t, en } = useLocale()
  const translate = sdkTranslator(en)
  const nav = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [active, setActive] = useState('quickstart')
  const searching = !!query.trim()
  const results = searching ? search(query) : []

  function close() {
    setQuery('')
    setExpanded(false)
  }

  useEffect(() => {
    const items = chapters.map(item => document.getElementById(item.id)!)
    let anchorTop: number
    function measure() {
      // Keep the highlighted chapter aligned with native fragment navigation.
      const padding = getComputedStyle(document.documentElement).scrollPaddingTop
      anchorTop = (parseFloat(padding) || 0) + parseFloat(getComputedStyle(items[0]).scrollMarginTop) + 1
      update()
    }
    function update() {
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      const current = items.findLast(item => item.getBoundingClientRect().top <= anchorTop)
      setActive((bottom ? items.at(-1)! : current ?? items[0]).id)
    }
    function dismiss(event: Event) {
      if (!nav.current?.contains(event.target as Node) && !(event.target as Element).closest('.language-switch')) close()
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && nav.current?.contains(event.target as Node)) {
        close()
        input.current?.focus()
      }
      if (event.key === '/' && !event.altKey && !event.ctrlKey && !event.metaKey &&
        !(event.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) {
        event.preventDefault()
        input.current?.focus()
      }
    }
    measure()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', measure)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', measure)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', handleKey)
    }
  }, [en])

  useEffect(() => {
    const panel = list.current
    if (!panel) return
    if (query) {
      panel.scrollTop = 0
      return
    }
    const link = panel.querySelector<HTMLAnchorElement>('[aria-current]')
    if (!link || !panel.clientHeight) return
    if (link.offsetTop < panel.scrollTop || link.offsetTop + link.offsetHeight > panel.scrollTop + panel.clientHeight) {
      panel.scrollTop = link.offsetTop - panel.clientHeight / 3
    }
  }, [active, expanded, query, en])

  return (
    <nav ref={nav} className={styles.contents} aria-label={t('SDK 文档目录', 'SDK contents')}>
      <div className={styles.searchBar}>
        <div className={styles.searchInput}>
          <Search size={17} aria-hidden />
          <input
            ref={input}
            aria-label={t('搜索参数、方法或用途', 'Search the API')}
            placeholder={t('搜索参数、方法或用途', 'Search the API')}
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'ArrowDown' && results.length && !event.nativeEvent.isComposing) {
                event.preventDefault()
                list.current?.querySelector('a')?.focus()
              }
              if (event.key === 'Enter' && results[0] && !event.nativeEvent.isComposing) {
                list.current?.querySelector('a')?.click()
                input.current?.blur()
              }
            }}
          />
          {query ? <button type="button" aria-label={t('清空搜索', 'Clear search')} onClick={close}><X size={16} /></button> : <kbd>/</kbd>}
        </div>
        <button type="button" aria-controls="sdk-index" aria-expanded={expanded || searching}
          className={styles.expandMenu} onClick={() => expanded || searching ? close() : setExpanded(true)}>
          {t('目录', 'Contents')} <ChevronDown size={16} />
        </button>
      </div>
      <div id="sdk-index" className={styles.toc} ref={list} data-open={expanded || searching}
        onKeyDown={event => {
          if (!searching || !['ArrowDown', 'ArrowUp'].includes(event.key)) return
          event.preventDefault()
          const anchor = event.target as HTMLAnchorElement
          const next = event.key === 'ArrowDown' ? anchor.nextElementSibling : anchor.previousElementSibling
          if (next instanceof HTMLAnchorElement) next.focus()
          else if (event.key === 'ArrowUp') input.current?.focus()
        }}
        onClick={event => { if ((event.target as Element).closest('a')) close() }}>
        {searching ? (
          <>
            <div className={styles.navGroup} role="status">
              {results.length ? t(`${results.length} 项匹配`, `${results.length} ${results.length === 1 ? 'match' : 'matches'}`)
                : t('未找到结果，试试“云量”或 exposure', 'No results. Try “coverage” or “exposure”.')}
            </div>
            {results.map(item => (
              <a href={'#' + item.id} key={item.id} className={styles.match}>
                <code>{translate(item.title)}</code><span>{translate(item.context)}</span>
              </a>
            ))}
          </>
        ) : menu.map(group => (
          <div key={group.title}>
            <div className={styles.navGroup}>{translate(group.title)}</div>
            {group.sections.map(({ id, title }) => (
              <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}>{translate(title)}</a>
            ))}
          </div>
        ))}
      </div>
    </nav>
  )
}
