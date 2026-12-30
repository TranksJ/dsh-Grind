/** 独立版的设置：填模型 API Key、接口地址、默认模型。数据存在本机 config.json。 */
import type { FormEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import { post, request } from '../request.js'
import { Icon } from '../ui/icons.js'

interface SettingsView {
  readonly baseUrl: string
  readonly model: string
  readonly models: readonly string[]
  readonly hasKey: boolean
  readonly deepseekBaseUrl: string
}

export function SettingsButton(): ReactNode {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<SettingsView | null>(null)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [state, setState] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'failed'>('idle')
  const box = useRef<HTMLDialogElement | null>(null)

  const load = async (): Promise<void> => {
    setState('loading')
    try {
      const next = await request<SettingsView>('', { patience: 8000 }, 'settings')
      setView(next)
      setBaseUrl(next.baseUrl)
      setModel(next.model)
      setApiKey('')
      setState('idle')
    } catch { setState('failed') }
  }
  useEffect(() => {
    if (!open) return
    box.current?.showModal()
    void load()
  }, [open])

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setState('saving')
    try {
      const next = await post<SettingsView>('/save', {
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      }, 'settings')
      setView(next)
      setBaseUrl(next.baseUrl)
      setModel(next.model)
      setApiKey('')
      setState('saved')
    } catch { setState('failed') }
  }

  const close = (): void => {
    box.current?.close()
    setOpen(false)
  }

  return (
    <>
      <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="settings" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="tune" size={16} />设置
      </button>
      {open && (
        <dialog ref={box} className="dt2-about" aria-labelledby="gr-settings-title" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === box.current) close() }}>
          <form className="dt2-about-body" onSubmit={(event) => { void save(event) }}>
            <header>
              <h2 id="gr-settings-title">模型设置</h2>
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label="关闭" title="关闭" onClick={close}><Icon name="close" /></button>
            </header>
            <p className="dt2-muted">独立版直接调用 OpenAI 兼容的模型接口，默认是 DeepSeek。Key 只保存在这台电脑的数据目录里。</p>
            <label className="dt2-field">
              <span className="dt2-label">API Key {view?.hasKey ? '（已填写，留空则不修改）' : '（必填）'}</span>
              <input className="dt2-input" data-gr-input="api-key" type="password" autoComplete="off" value={apiKey} placeholder={view?.hasKey ? '留空保持原来的 Key' : 'sk-…'} onChange={(event) => setApiKey(event.target.value)} />
            </label>
            <label className="dt2-field">
              <span className="dt2-label">接口地址</span>
              <input className="dt2-input" data-gr-input="base-url" value={baseUrl} placeholder="https://api.deepseek.com" onChange={(event) => setBaseUrl(event.target.value)} />
            </label>
            <label className="dt2-field">
              <span className="dt2-label">默认模型</span>
              <input className="dt2-input" data-gr-input="model" value={model} placeholder="deepseek-chat" onChange={(event) => setModel(event.target.value)} />
            </label>
            {view && view.models.length > 0 && (
              <p className="dt2-muted">可选模型：{view.models.join('、')}</p>
            )}
            <p className={state === 'failed' ? 'dt2-error' : 'dt2-muted'} role="status">
              {state === 'loading' ? '正在读取…' : state === 'saving' ? '正在保存…' : state === 'saved' ? '已保存。' : state === 'failed' ? '保存失败，请检查填写是否正确。' : '也可以在启动前设置 DEEPSEEK_API_KEY 环境变量。'}
            </p>
            <div className="dt2-row">
              <button type="submit" className="dt2-btn dt2-btn-accent" disabled={state === 'saving'}>{state === 'saving' ? '保存中…' : '保存'}</button>
              <button type="button" className="dt2-btn" onClick={close}>关闭</button>
            </div>
          </form>
        </dialog>
      )}
    </>
  )
}
