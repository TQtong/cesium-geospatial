'use client'
import { useLocale } from './locale'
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
  const { t } = useLocale()
  const messages = {
    idle: '',
    required: t('请填写 Cesium ion 访问令牌。', 'Enter a Cesium ion access token.'),
    memory: t('令牌仅在当前页面有效，刷新后清除。', 'Your token will be cleared when you reload this page.'),
    saved: t('已保存到当前标签页。', 'Token saved in this tab.'),
    blocked: t('浏览器禁止会话存储，刷新后将清除令牌。', 'Session storage is blocked. Reloading will clear your token.'),
    cleared: t('已清除令牌。', 'Token cleared.')
  }
  const [message, setMessage] = useState<keyof typeof messages>('idle')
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
          setMessage('required')
          return
        }
        if (memoryOnly) {
          pageToken = token
          setMessage('memory')
        } else {
          try {
            sessionStorage.setItem('cg.ion', token)
            setMessage('saved')
          } catch {
            pageToken = token
            setMessage('blocked')
          }
        }
        onSave?.(token)
      }}
    >
      <label>
        {t('Cesium ion 访问令牌', 'Cesium ion Access Token')}
        <input
          type="password"
          autoComplete="off"
          placeholder={t('输入 Cesium ion 访问令牌', 'Enter Cesium ion access token')}
          value={ion}
          onChange={(e) => setIon(e.target.value)}
        />
      </label>
      <div>
        <button className="solid" type="submit">
          {onSave ? t('保存并运行', 'Save and run') : t('保存凭证', 'Save token')}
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
              setMessage('cleared')
            }}
          >
            {t('清除凭证', 'Clear token')}
          </button>
        )}
      </div>
      <span role="status">{messages[message]}</span>
    </form>
  )
}
