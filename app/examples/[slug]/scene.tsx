'use client'
import { Component, type ReactNode, useEffect, useState } from 'react'
import { AccessForm, getKeys } from '../../keys'
import type { Example } from '../../data'
import { publicPath } from '../../public-path'
import Link from 'next/link'

type Engine = typeof import('@cesium-geospatial/core')
type Global = Window & { Cesium?: typeof import('cesium'); CESIUM_BASE_URL?: string }
let loading: Promise<Engine> | undefined

function boot() {
  if (loading) return loading
  const host = window as Global
  const cesiumBase = publicPath('/cesium/')
  host.CESIUM_BASE_URL = cesiumBase
  if (!document.querySelector('link[data-cesium]')) {
    const css = document.createElement('link')
    css.dataset.cesium = 'true'
    css.rel = 'stylesheet'
    css.href = cesiumBase + 'Widgets/widgets.css'
    document.head.append(css)
  }
  loading = new Promise<void>((resolve, reject) => {
    if (host.Cesium) return resolve()
    const script = document.createElement('script')
    script.src = cesiumBase + 'Cesium.js'
    script.onload = () => (host.Cesium ? resolve() : reject(Error('Cesium 未完成初始化。')))
    script.onerror = () => {
      script.remove()
      reject(Error('无法加载 Cesium，请检查网站资源。'))
    }
    document.head.append(script)
  })
    .then(() => import('@cesium-geospatial/core'))
    .catch((e) => {
      loading = undefined
      throw e
    })
  return loading
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="status-card" role="alert">
      <h1>场景加载失败</h1>
      <p>{message}</p>
      <button onClick={() => window.location.reload()}>重新加载</button>
    </div>
  )
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <ErrorCard message="无法初始化此案例，请检查浏览器 WebGL2 支持。" />
    ) : (
      this.props.children
    )
  }
}
export default function Scene({ item }: { item: Example }) {
  const [engine, setEngine] = useState<Engine>()
  const [failure, setFailure] = useState('')
  const [access, setAccess] = useState<ReturnType<typeof getKeys>>()
  const [needsKey, setNeedsKey] = useState(false)
  useEffect(() => {
    const keys = access ?? getKeys()
    if (item.online && !keys.ion && (item.online === 'terrain' || !keys.google)) {
      setNeedsKey(true)
      return
    }
    setNeedsKey(false)
    let disposed = false
    let restore: (() => void) | undefined
    boot()
      .then((module) => {
        if (disposed) return
        const c = (window as Global).Cesium!
        const previousIon = c.Ion.defaultAccessToken,
          previousGoogle = c.GoogleMaps.defaultApiKey
        if (item.online && keys.ion) c.Ion.defaultAccessToken = keys.ion
        if (item.online === 'tiles' && keys.google) c.GoogleMaps.defaultApiKey = keys.google
        restore = () => {
          c.Ion.defaultAccessToken = previousIon
          c.GoogleMaps.defaultApiKey = previousGoogle
        }
        setEngine(module)
      })
      .catch((e) => {
        if (!disposed) setFailure(String(e))
      })
    return () => {
      disposed = true
      restore?.()
    }
  }, [item.online, access])
  const scenario = engine?.scenarios.find((s) => s.caseId === item.slug)
  return (
    <div className="scene-host">
      {needsKey ? (
        <div className="gate">
          <section>
            <h2>{item.online === 'terrain' ? '加载全球地形' : '加载实景三维瓦片'}</h2>
            <p>
              {item.online === 'terrain'
                ? '此案例使用 Cesium World Terrain，需要能访问 ion 资产 1 的令牌。'
                : '可填写启用 Map Tiles API 的 Google 密钥，或有权访问 Google 实景瓦片的 Cesium ion 令牌。'}
            </p>
            <p>
              {process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
                ? '凭证只保存在页面内存中，刷新后清除。'
                : '凭证保存在当前标签页。'}
              请求在线资源可能产生服务商费用。
            </p>
            <AccessForm terrain={item.online === 'terrain'} onSave={setAccess} />
            <div className="gate-links">
              <Link href="/docs#keys">配置指南</Link>
              {item.hasClouds ? (
                <Link href="/examples/27-clouds-basic">免凭证体验体积云</Link>
              ) : (
                <Link href="/examples/14-atmosphere-origin-rebasing">免凭证体验小东京</Link>
              )}
            </div>
          </section>
        </div>
      ) : failure ? (
        <ErrorCard message={failure} />
      ) : !engine ? (
        <div className="status-card" role="status">
          <h1>{item.title}</h1>
          <p>正在加载 CesiumJS 1.133.1…</p>
        </div>
      ) : scenario ? (
        <Boundary>
          <engine.GeospatialCasePage
            scenario={scenario}
            development={process.env.NODE_ENV === 'development'}
          />
        </Boundary>
      ) : (
        <ErrorCard message="当前渲染库中没有该案例。" />
      )}
    </div>
  )
}
