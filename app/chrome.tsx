import Link from 'next/link'
import { ArrowUpRight, Github, KeyRound } from 'lucide-react'
import { reference } from './data'

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Cesium Geospatial 首页">
      <svg
        width="39"
        height="39"
        viewBox="0 0 40 40"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <g transform="rotate(-27 20 20)">
          <circle cx="20" cy="20" r="13.8" />
          <ellipse cx="20" cy="20" rx="20.6" ry="6.1" />
          <path d="M8.2 12.9C12 9.3 28 9.3 31.8 12.9M8.2 27.1C12 30.7 28 30.7 31.8 27.1" />
          <circle cx="36.7" cy="16.5" r="1.9" fill="currentColor" />
        </g>
      </svg>
      Cesium Geospatial
    </Link>
  )
}

export function Header({ docs = false, sdk = false, scrolled = false }: {
  docs?: boolean
  sdk?: boolean
  scrolled?: boolean
}) {
  const home = !docs && !sdk
  return (
    <header className={`top${home ? ' overlay' : ''}${!home || scrolled ? ' paper' : ''}`}>
      <div className="wrap topline">
        <Brand />
        <nav aria-label="主导航">
          <Link href="/#examples" aria-current={home ? 'page' : undefined}>
            案例库
          </Link>
          <Link href="/sdk" aria-current={sdk ? 'page' : undefined}>
            SDK 文档
          </Link>
          <Link href="/docs" aria-current={docs ? 'page' : undefined}>
            使用指南
          </Link>
          <Link href="/docs#keys" aria-label="访问凭证" className="key-link" title="访问凭证">
            <KeyRound size={17} />
            <span>访问凭证</span>
          </Link>
          <a
            className="reference"
            href={reference}
            target="_blank"
            rel="noreferrer"
            title="GitHub · three-geospatial 参考项目"
          >
            <Github size={19} />
            <span>参考项目</span>
            <ArrowUpRight size={15} />
          </a>
        </nav>
      </div>
    </header>
  )
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <Brand />
        <div>
          <Link href="/sdk">SDK 文档</Link>{'　'}
          渲染算法与部分封面参考{' '}
          <a href={reference} target="_blank" rel="noreferrer">
            three-geospatial
          </a>
          　<Link href="/docs#credits">资源与署名</Link>
        </div>
      </div>
    </footer>
  )
}
