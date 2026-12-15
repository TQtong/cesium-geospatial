import type { Metadata } from 'next'
import '@fontsource-variable/manrope'
import './styles.css'
export const metadata: Metadata = {
  title: { default: 'Cesium Geospatial · 地理空间渲染案例库', template: '%s · Cesium Geospatial' },
  description: '使用 cesium-geospatial SDK 为 CesiumJS Viewer 添加大气、星空和体积云。查看 SDK 文档和 33 个交互式渲染案例。'
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
