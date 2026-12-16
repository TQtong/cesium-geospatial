'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  LayoutGrid,
  List,
  MapPin,
  Search,
  X,
  KeyRound
} from 'lucide-react'
import { useLocale, PageInfo } from './locale'
import { featured, gallery, getExample, groups, groupNames } from './data'
import { Header } from './chrome'
import { ExampleLinks } from './example-links'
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
  const { t } = useLocale()
  const [index, setIndex] = useState(0)
  const slide = featured[index],
    scene = getExample(slide.id)
  const go = (step: number) => setIndex((n) => (n + step + featured.length) % featured.length)
  return (
    <section className="hero" aria-label={t('精选案例', 'Featured examples')} aria-roledescription={t('轮播', 'carousel')}>
      <PageInfo title={'Cesium Geospatial · ' + t('地理空间渲染案例库', 'Geospatial Rendering Gallery')} />
      <img className="cover" src={publicPath(scene.image)} key={scene.id} fetchPriority="high" alt="" />
      <div className="wrap hero-inside">
        <div key={index} className="intro" aria-live="polite">
          <div className="location">
            <MapPin size={16} />
            {t(slide.place, slide.placeEn)}
            <span>{slide.coords}</span>
          </div>
          <h1>{t(slide.heading, slide.headingEn)}</h1>
          <p>{t(slide.subtitle, slide.subtitleEn)}</p>
          <div className="hero-actions">
            <ExampleLinks item={scene} />
          </div>
        </div>
        <div className="hero-foot">
          <div className="pages">
            {featured.map((item, i) => (
              <button
                key={item.id}
                aria-label={t('显示 ' + item.heading, 'Show ' + item.headingEn)}
                aria-current={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <div className="pager">
            <span>
              0{index + 1} <i>/</i> 0{featured.length}
            </span>
            <button aria-label={t('上一个精选案例', 'Previous featured example')} onClick={() => go(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label={t('下一个精选案例', 'Next featured example')} onClick={() => go(1)}>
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
function ExampleCover({ item }: { item: (typeof gallery)[number] }) {
  const { t } = useLocale()
  const cover = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    function closeOutside(event: Event) {
      if (!cover.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [open])
  return (
    <div
      ref={cover}
      className="art"
      data-open={open}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true) }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setOpen(false) }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          cover.current?.querySelector('button')?.focus()
          setOpen(false)
        }
      }}
    >
      <img src={publicPath(item.image)} loading="lazy" alt="" />
      <span className="id">{item.slug.slice(0, 2)}</span>
      <button
        className="cover-trigger"
        type="button"
        tabIndex={-1}
        aria-label={t('选择案例版本 · ' + item.title, 'Choose version · ' + item.titleEn)}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Ellipsis size={20} aria-hidden />
      </button>
      <ExampleLinks item={item} compact />
    </div>
  )
}

export function Gallery() {
  const { t, en } = useLocale()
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
      [item.slug, item.name, item.title, item.titleEn, item.group, groupNames[item.group], item.story]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  return (
    <section id="examples" className="wrap examples" aria-label={t('案例库', 'Example gallery')}>
      <div className="toolrow">
        <div className="filters" aria-label={t('案例分类', 'Example categories')}>
          {groups.map((g) => (
            <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>
              {t(g, groupNames[g])}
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
              aria-label={t('搜索案例', 'Search examples')}
              placeholder={t('搜索案例', 'Search examples')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('')
              }}
            />
            {query ? (
              <button aria-label={t('清空搜索', 'Clear search')} onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>
          <div className="view">
            <button aria-pressed={!list} aria-label={t('网格视图', 'Grid view')} onClick={() => setList(false)}>
              <LayoutGrid size={18} />
            </button>
            <button aria-pressed={list} aria-label={t('列表视图', 'List view')} onClick={() => setList(true)}>
              <List size={20} />
            </button>
          </div>
        </div>
      </div>
      <span className="sr" aria-live="polite">
        {t(`找到 ${results.length} 个案例`, `${results.length} ${results.length === 1 ? 'example' : 'examples'} found`)}
      </span>
      <div className={list ? 'cards as-list' : 'cards'}>
        {results.map((item) => (
          <article key={item.slug} className="card">
            <ExampleCover item={item} />
            <div className="caption">
              <h2>{t(item.title, item.titleEn)}</h2>
              <p>{en ? groupNames[item.group] : item.group}</p>
            </div>
            {item.online && (
              <span className="requires" title={t('需要在线服务凭证', 'An access token is required')}>
                <KeyRound size={15} />
                <span className="sr">{t('需要凭证', 'Token required')}</span>
              </span>
            )}
          </article>
        ))}
      </div>
      {!results.length && (
        <div className="empty">
          <Search size={28} />
          <h2>{t('没有匹配的案例', 'No matching examples')}</h2>
          <button
            onClick={() => {
              setQuery('')
              setGroup(groups[0])
            }}
          >
            {t('显示全部案例', 'Show all examples')}
          </button>
        </div>
      )}
    </section>
  )
}
