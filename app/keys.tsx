'use client'
import { useEffect, useState } from 'react'

type Keys = { ion: string; google: string }
// GitHub project sites under the same account share a storage origin.
const memoryOnly = process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
let pageKeys: Keys = { ion: '', google: '' }

function readOverrides(): Keys {
  if (memoryOnly) return pageKeys
  try {
    return { ion: sessionStorage.getItem('cg.ion') || '', google: sessionStorage.getItem('cg.google') || '' }
  } catch {
    return pageKeys
  }
}

export function getKeys(): Keys {
  const keys = readOverrides()
  if (memoryOnly) return keys
  return {
    ion: keys.ion || process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN || '',
    google: keys.google || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
  }
}
export function AccessForm({
  terrain = false,
  onSave
}: {
  terrain?: boolean
  onSave?: (keys: Keys) => void
}) {
  const [message, setMessage] = useState('')
  const [ion, setIon] = useState('')
  const [google, setGoogle] = useState('')
  useEffect(() => {
    const keys = readOverrides()
    setIon(keys.ion)
    setGoogle(keys.google)
  }, [])
  return (
    <form
      className="access"
      onSubmit={(e) => {
        e.preventDefault()
        const current = { ion: ion.trim(), google: google.trim() }
        if (!current.ion && (terrain || !current.google)) {
          setMessage(terrain ? '需要 Cesium ion 访问令牌。' : '请填写任意一种凭证。')
          return
        }
        if (memoryOnly) {
          pageKeys = current
          setMessage('凭证仅在当前页面有效，刷新后清除。')
        } else {
          try {
            sessionStorage.setItem('cg.ion', current.ion)
            if (!terrain) sessionStorage.setItem('cg.google', current.google)
            setMessage('已保存到当前标签页。')
          } catch {
            pageKeys = current
            setMessage('浏览器禁止会话存储，刷新后将清除凭证。')
          }
        }
        onSave?.(current)
      }}
    >
      <label>
        Cesium ion Access Token
        <input
          type="password"
          autoComplete="off"
          placeholder="输入浏览器访问令牌"
          value={ion}
          onChange={(e) => setIon(e.target.value)}
        />
      </label>
      {!terrain && (
        <label>
          Google Maps API Key
          <input
            type="password"
            autoComplete="off"
            placeholder="需要启用 Map Tiles API"
            value={google}
            onChange={(e) => setGoogle(e.target.value)}
          />
        </label>
      )}
      <div>
        <button className="solid" type="submit">
          {onSave ? '保存并运行' : '保存凭证'}
        </button>
        {!onSave && (
          <button
            type="button"
            onClick={() => {
              pageKeys = { ion: '', google: '' }
              if (!memoryOnly) {
                try {
                  sessionStorage.removeItem('cg.ion')
                  sessionStorage.removeItem('cg.google')
                } catch {}
              }
              setIon('')
              setGoogle('')
              setMessage('已清除标签页凭证。')
            }}
          >
            清除凭证
          </button>
        )}
      </div>
      <span role="status">{message}</span>
    </form>
  )
}
