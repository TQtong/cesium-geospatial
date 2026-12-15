'use client'
import { useEffect, useState } from 'react'

// GitHub project sites under the same account share a storage origin.
const memoryOnly = process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'
let pageToken = ''

function readToken(): string {
  if (memoryOnly) return pageToken
  try {
    return sessionStorage.getItem('cg.ion') || pageToken
  } catch {
    return pageToken
  }
}

export function getIonToken(): string {
  return readToken() || (memoryOnly ? '' : process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN?.trim() || '')
}

export function AccessForm({ onSave }: { onSave?: (token: string) => void }) {
  const [message, setMessage] = useState('')
  const [ion, setIon] = useState('')
  useEffect(() => {
    setIon(readToken())
  }, [])
  return (
    <form
      className="access"
      onSubmit={(e) => {
        e.preventDefault()
        const token = ion.trim()
        if (!token) {
          setMessage('请填写 Cesium ion 访问令牌。')
          return
        }
        if (memoryOnly) {
          pageToken = token
          setMessage('令牌仅在当前页面有效，刷新后清除。')
        } else {
          try {
            sessionStorage.setItem('cg.ion', token)
            setMessage('已保存到当前标签页。')
          } catch {
            pageToken = token
            setMessage('浏览器禁止会话存储，刷新后将清除令牌。')
          }
        }
        onSave?.(token)
      }}
    >
      <label>
        Cesium ion Access Token
        <input
          type="password"
          autoComplete="off"
          placeholder="输入 Cesium ion 访问令牌"
          value={ion}
          onChange={(e) => setIon(e.target.value)}
        />
      </label>
      <div>
        <button className="solid" type="submit">
          {onSave ? '保存并运行' : '保存凭证'}
        </button>
        {!onSave && (
          <button
            type="button"
            onClick={() => {
              pageToken = ''
              if (!memoryOnly) {
                try {
                  sessionStorage.removeItem('cg.ion')
                } catch {}
              }
              setIon('')
              setMessage('已清除令牌。')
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
