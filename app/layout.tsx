import '@fontsource-variable/manrope'
import './styles.css'
import { LocaleProvider } from './locale'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body><LocaleProvider>{children}</LocaleProvider></body>
    </html>
  )
}
