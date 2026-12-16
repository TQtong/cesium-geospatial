'use client'

import { useRef } from 'react'
import { CodeXml, X } from 'lucide-react'
import { CodeBlock } from '../sdk/controls'

export default function CaseCode({ filename, code, sdk }: { filename: string; code: string; sdk: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="show-code" type="button" onClick={() => dialog.current?.showModal()}
        title="查看代码" aria-label="查看代码" aria-haspopup="dialog">
        <CodeXml size={18} />
        <span>查看代码</span>
      </button>
      <dialog ref={dialog} className="case-code" aria-labelledby="case-code-title">
        <header>
          <h2 id="case-code-title">{sdk ? 'SDK 案例' : '场景定义'}</h2>
          <button type="button" aria-label="关闭代码" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </header>
        <p>{sdk
          ? '安装 cesium-geospatial 并配置 Cesium 静态资源。将代码保存为下方文件，调用 mount(container) 创建场景，就绪后调用 adjust(controller) 改变效果，离开时调用 controller.destroy()。'
          : '这是案例库中的场景配置，依赖本仓库的内部模块。切换到 SDK 案例可查看 npm 接入代码。'}</p>
        <CodeBlock label={filename}>{code}</CodeBlock>
      </dialog>
    </>
  )
}
