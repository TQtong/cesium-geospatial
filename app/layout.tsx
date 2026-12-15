import type { Metadata } from 'next'
import '@fontsource-variable/manrope'
import './styles.css'
export const metadata: Metadata = {
  title: { default: 'Cesium Geospatial · 地理空间渲染案例库', template: '%s · Cesium Geospatial' },
  description: '探索用 CesiumJS 实现的 33 个交互式地理空间渲染案例，涵盖大气、云、天空与后期处理。'
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
