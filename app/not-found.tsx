'use client'

import Link from 'next/link'
import { Header } from './chrome'
import { PageInfo, useLocale } from './locale'

export default function NotFound() {
  const { t } = useLocale()
  const title = t('找不到页面', 'Page not found')
  return (
    <>
      <Header missing />
      <PageInfo title={title + ' · Cesium Geospatial'} />
      <main className="empty">
        <h1>404 · {title}</h1>
        <Link className="back-home" href="/#examples">{t('返回案例库', 'Back to gallery')}</Link>
      </main>
    </>
  )
}
