'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  CodeXml,
  LayoutGrid,
  List,
  MapPin,
  Play,
  Search,
  X,
  KeyRound
} from 'lucide-react'
import { featured, gallery, getExample, groups } from './data'
import { Header } from './chrome'
import { publicPath } from './public-path'

export function HomeHeader() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return <Header scrolled={scrolled} />
}

export function Hero() {
  const [index, setIndex] = useState(0)
  const slide = featured[index],
    scene = getExample(slide.id)
  const go = (step: number) => setIndex((n) => (n + step + featured.length) % featured.length)
  return (
    <section className="hero" aria-label="精选案例" aria-roledescription="轮播">
      <img className="cover" src={publicPath(scene.image)} key={scene.id} fetchPriority="high" alt="" />
      <div className="wrap hero-inside">
        <div key={index} className="intro" aria-live="polite">
          <div className="location">
            <MapPin size={16} />
            {slide.place}
            <span>{slide.coords}</span>
          </div>
          <h1>{slide.heading}</h1>
          <p>{slide.subtitle}</p>
          <div className="hero-actions">
            <Link href={'/examples/' + scene.slug} className="primary">
              <Play size={15} fill="currentColor" />
              运行案例
            </Link>
            <a href={scene.source} target="_blank" rel="noreferrer" className="secondary">
              <CodeXml size={19} />
              参考源码
            </a>
          </div>
        </div>
        <div className="hero-foot">
          <div className="pages">
            {featured.map((item, i) => (
              <button
                key={item.id}
                aria-label={'显示 ' + item.heading}
                aria-current={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <div className="pager">
            <span>
              0{index + 1} <i>/</i> 0{featured.length}
            </span>
            <button aria-label="上一个精选案例" onClick={() => go(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="下一个精选案例" onClick={() => go(1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      <Link className="art-credit" href="/docs#credits">
        © Shota Matsuda · three-geospatial{scene.online ? ' / Google Maps' : ' / Glen Fox'}
      </Link>
    </section>
  )
}
export function Gallery() {
  const [group, setGroup] = useState<string>(groups[0])
  const [query, setQuery] = useState('')
  const [list, setList] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.activeElement !== search.current
      ) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    document.addEventListener('keydown', focus)
    return () => document.removeEventListener('keydown', focus)
  }, [])
  const results = gallery.filter(
    (item) =>
      (group === groups[0] || item.group === group) &&
      [item.slug, item.name, item.title, item.group, item.story]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  return (
    <section id="examples" className="wrap examples" aria-label="案例库">
      <div className="toolrow">
        <div className="filters" aria-label="案例分类">
          {groups.map((g) => (
            <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>
              {g}
              {g === groups[0] && <small>{gallery.length}</small>}
            </button>
          ))}
        </div>
        <div className="tools">
          <label className="search">
            <Search size={17} />
            <input
              type="text"
              ref={search}
              aria-label="搜索案例"
              placeholder="搜索案例"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('')
              }}
            />
            {query ? (
              <button aria-label="清空搜索" onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>
          <div className="view">
            <button aria-pressed={!list} aria-label="网格视图" onClick={() => setList(false)}>
              <LayoutGrid size={18} />
            </button>
            <button aria-pressed={list} aria-label="列表视图" onClick={() => setList(true)}>
              <List size={20} />
            </button>
          </div>
        </div>
      </div>
      <span className="sr" aria-live="polite">
        找到 {results.length} 个案例
      </span>
      <div className={list ? 'cards as-list' : 'cards'}>
        {results.map((item) => (
          <Link key={item.slug} className="card" href={'/examples/' + item.slug} prefetch={false}>
            <div className="art">
              <img src={publicPath(item.image)} loading="lazy" alt="" />
              <span className="launch">
                <CirclePlay size={36} strokeWidth={1.4} />
              </span>
              <span className="id">{item.slug.slice(0, 2)}</span>
            </div>
            <div className="caption">
              <h2>{item.title}</h2>
              <p>{item.name}</p>
            </div>
            {item.online && (
              <span className="requires" title="需要在线服务凭证">
                <KeyRound size={15} />
                <span className="sr">需要凭证</span>
              </span>
            )}
            <ArrowUpRight className="open-arrow" size={19} />
          </Link>
        ))}
      </div>
      {!results.length && (
        <div className="empty">
          <Search size={28} />
          <h2>没有匹配的案例</h2>
          <button
            onClick={() => {
              setQuery('')
              setGroup(groups[0])
            }}
          >
            显示全部案例
          </button>
        </div>
      )}
    </section>
  )
}
