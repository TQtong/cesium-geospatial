'use client'
import { useEffect, useState } from 'react'

type Keys = { ion: string; google: string }
export function getKeys(): Keys {
  const defaults = {
    ion: process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN || '',
    google: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
  }
  try {
    return {
      ion: sessionStorage.getItem('cg.ion') || defaults.ion,
      google: sessionStorage.getItem('cg.google') || defaults.google
    }
  } catch {
    return defaults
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
    try {
      setIon(sessionStorage.getItem('cg.ion') || '')
      setGoogle(sessionStorage.getItem('cg.google') || '')
    } catch {}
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
        try {
          sessionStorage.setItem('cg.ion', current.ion)
          if (!terrain) sessionStorage.setItem('cg.google', current.google)
          setMessage('已保存到当前标签页。')
        } catch {
          setMessage('浏览器禁止会话存储，凭证仅用于本次加载。')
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
              try {
                sessionStorage.removeItem('cg.ion')
                sessionStorage.removeItem('cg.google')
              } catch {}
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
