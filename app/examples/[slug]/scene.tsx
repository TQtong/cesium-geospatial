'use client'
import { Component, type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { CaseController } from 'cesium-geospatial/examples'
import published from 'cesium-geospatial-published/package.json'
import { useLocale } from '../../locale'
import { localizeMessage } from '../../../packages/geospatial/src/components/messages'
import { actionEn } from '../actions'
import { AccessForm, getIonToken } from '../../keys'
import type { Example } from '../../data'
import { publicPath } from '../../public-path'
import Link from 'next/link'

type Demo = typeof import('../../../examples/sdk').demos[string]
type Engine = typeof import('cesium-geospatial/react') | { demo: Demo }
type Global = Window & { Cesium?: typeof import('cesium'); CESIUM_BASE_URL?: string }
let loading: Promise<void> | undefined
const assets = {
  assetBaseUrl: publicPath('/textures/EffectList/three-geospatial'),
  stbnUrl: process.env.VITE_STBN_URL || undefined,
  clutBaseUrl: process.env.VITE_THREE_GEOSPATIAL_CLUT_ROOT || undefined
}

const errors: Record<string, string> = {
  'Cesium 未完成初始化。': 'Cesium did not initialize.',
  '无法加载 Cesium，请检查网站资源。': 'Could not load Cesium. Check the site assets.',
  '当前 SDK 中没有该案例。': 'This example is missing from the SDK.',
  '当前渲染库中没有该案例。': 'This example is missing from the renderer.',
  '无法初始化此案例，请检查浏览器 WebGL2 支持。': 'Could not initialize this example. Check WebGL2 support in your browser.'
}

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
  }).catch((e) => {
    loading = undefined
    throw e
  })
  return loading
}

async function loadEngine(sdk: boolean, slug: string): Promise<Engine> {
  await boot()
  if (!sdk) return import('cesium-geospatial/react')
  const { demos } = await import('../../../examples/sdk')
  const demo = demos[slug]
  if (!demo) throw Error('当前 SDK 中没有该案例。')
  return { demo }
}

function ErrorCard({ message }: { message: string }) {
  const { t, locale } = useLocale()
  return (
    <div className="status-card" role="alert">
      <h1>{t('场景加载失败', 'Scene failed to load')}</h1>
      <p>{locale === 'en' && Object.hasOwn(errors, message) ? errors[message] : localizeMessage(message, locale)}</p>
      <button onClick={() => window.location.reload()}>{t('重新加载', 'Reload')}</button>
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
function SdkScene({ demo }: { demo: Demo }) {
  const host = useRef<HTMLDivElement>(null)
  const [controller, setController] = useState<CaseController>()
  useEffect(() => {
    const instance = demo.mount(host.current!, assets)
    setController(instance)
    return instance.destroy
  }, [demo])
  return (
    <div className="geospatial-case" data-case-id={controller?.scenario.caseId}>
      <div ref={host} className="cesium-host" />
      {controller && <SdkAction controller={controller} demo={demo} />}
    </div>
  )
}

function SdkAction({ controller, demo }: { controller: CaseController; demo: Demo }) {
  const { t, locale, en } = useLocale()
  const ui = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const [changed, setChanged] = useState(false)
  if (ui.state === 'error') return <ErrorCard message={ui.errorMessage || ui.statusMessage} />
  if (ui.state === 'loading') {
    return <div className="status-card status-loading" role="status">{localizeMessage(ui.statusMessage, locale)}</div>
  }
  function toggle() {
    if (changed) controller.restoreSource()
    else demo.adjust(controller)
    setChanged(!changed)
  }
  return (
    <div className="sdk-tools" data-scene-state={ui.state}>
      <span>cesium-geospatial@{published.version}</span>
      <button className="sdk-action" type="button" onClick={toggle} aria-pressed={changed}>
        {changed ? t('恢复初始效果', 'Restore defaults') : en ? actionEn[demo.actionLabel] ?? demo.actionLabel : demo.actionLabel}
      </button>
      {ui.actionError && <p role="alert">{localizeMessage(ui.actionError, locale)}</p>}
    </div>
  )
}

export default function Scene({ item, sdk }: { item: Example; sdk: boolean }) {
  const { locale, t } = useLocale()
  const [engine, setEngine] = useState<Engine>()
  const [failure, setFailure] = useState('')
  const [access, setAccess] = useState<string>()
  const [needsKey, setNeedsKey] = useState(false)
  useEffect(() => {
    const token = item.online ? access ?? getIonToken() : ''
    if (item.online && !token) {
      setNeedsKey(true)
      return
    }
    setNeedsKey(false)
    let disposed = false
    let restore: (() => void) | undefined
    loadEngine(sdk, item.slug)
      .then((module) => {
        if (disposed) return
        if (token) {
          const { Ion } = (window as Global).Cesium!
          const previous = Ion.defaultAccessToken
          Ion.defaultAccessToken = token
          restore = () => {
            if (Ion.defaultAccessToken === token) Ion.defaultAccessToken = previous
          }
        }
        setEngine(module)
      })
      .catch((e) => {
        if (!disposed) setFailure(e instanceof Error ? e.message : String(e))
      })
    return () => {
      disposed = true
      restore?.()
    }
  }, [item.online, access, sdk, item.slug])
  const scenario = useMemo(() => {
    if (!engine || 'demo' in engine) return
    const source = engine.scenarios.find((s) => s.caseId === item.slug)
    return source && { ...source, runtime: { ...source.runtime, ...assets } }
  }, [engine, item.slug])
  const base = sdk ? '/sdk/examples/' : '/examples/'
  return (
    <div className="scene-host">
      {needsKey ? (
        <div className="gate">
          <section>
            <h2>{item.online === 'terrain' ? t('加载全球地形', 'Load World Terrain') : t('加载实景三维瓦片', 'Load Photorealistic 3D Tiles')}</h2>
            <p>
              {item.online === 'terrain'
                ? t('此案例使用 Cesium World Terrain，需要能访问 ion 资产 1 的令牌。', 'Cesium World Terrain requires a Cesium ion token with access to asset 1.')
                : t('此案例通过 Cesium ion 加载 Google 实景三维瓦片，需要能访问资产 2275207 的令牌。', 'Google Photorealistic 3D Tiles require a Cesium ion token with access to asset 2275207.')}
            </p>
            <p>
              {process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
                ? t('凭证只保存在页面内存中，刷新后清除。', 'Your token stays in memory until you reload this page. ')
                : t('凭证保存在当前标签页。', 'Your token is saved in this tab. ')}
              {t('请求在线资源可能产生服务商费用。', 'The provider may charge for online requests.')}
            </p>
            <AccessForm onSave={setAccess} />
            <div className="gate-links">
              <Link href="/docs#keys">{t('配置指南', 'Setup guide')}</Link>
              {item.hasClouds ? (
                <Link href={base + '27-clouds-basic'}>{t('免凭证体验体积云', 'Try clouds without a token')}</Link>
              ) : (
                <Link href={base + '14-atmosphere-origin-rebasing'}>{t('免凭证体验小东京', 'Try Littlest Tokyo without a token')}</Link>
              )}
            </div>
          </section>
        </div>
      ) : failure ? (
        <ErrorCard message={failure} />
      ) : !engine ? (
        <div className="status-card" role="status">
          <h1>{t(item.title, item.titleEn)}</h1>
          <p>{t('正在加载 CesiumJS 1.133.1…', 'Loading CesiumJS 1.133.1…')}</p>
        </div>
      ) : 'demo' in engine ? (
        <Boundary>
          <SdkScene demo={engine.demo} />
        </Boundary>
      ) : scenario ? (
        <Boundary>
          <engine.GeospatialCasePage
            scenario={scenario}
            locale={locale}
            development={process.env.NODE_ENV === 'development'}
          />
        </Boundary>
      ) : (
        <ErrorCard message="当前渲染库中没有该案例。" />
      )}
    </div>
  )
}
