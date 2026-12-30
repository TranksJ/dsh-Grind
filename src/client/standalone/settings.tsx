/** 独立版的设置：选服务商、填 API Key、接口地址、默认模型和思考强度。数据存在本机 config.json。 */
import type { FormEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import { DEFAULT_EFFORTS, effortLabel, presetOf, PROVIDERS, providerOf } from '../../model/providers.js'
import type { ProviderId } from '../../model/providers.js'
import { ApiError, post, request } from '../request.js'
import { Icon } from '../ui/icons.js'

interface SettingsView {
  readonly provider: string
  readonly baseUrl: string
  readonly model: string
  readonly models: readonly string[]
  readonly reasoningEffort: string
  readonly hasKey: boolean
  readonly deepseekBaseUrl: string
}

interface ServerModel {
  readonly id: string
  readonly name: string
  readonly efforts: readonly string[]
  readonly seesImages?: boolean
}

const LOOK_PATIENCE_MS = 20_000

export function SettingsButton(): ReactNode {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<SettingsView | null>(null)
  const [provider, setProvider] = useState<ProviderId>('deepseek')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [effort, setEffort] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [serverModels, setServerModels] = useState<readonly ServerModel[]>([])
  const [modelsState, setModelsState] = useState<'idle' | 'loading' | 'loaded' | 'failed'>('idle')
  const [modelsError, setModelsError] = useState('')
  const [state, setState] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'failed'>('idle')
  const [problem, setProblem] = useState('')
  const box = useRef<HTMLDialogElement | null>(null)
  const lookSeq = useRef(0)

  const adopt = (next: SettingsView): void => {
    setView(next)
    setProvider(providerOf(next.provider))
    setBaseUrl(next.baseUrl)
    setModel(next.model)
    setEffort(next.reasoningEffort ?? '')
    setApiKey('')
    setProblem('')
  }

  const lookModels = async (where: string, key: string, refresh = false, takeFirst = false): Promise<void> => {
    const mine = ++lookSeq.current
    setModelsState('loading')
    setModelsError('')
    try {
      const next = await request<{ models: readonly ServerModel[] }>('/models', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider: 'opencode-go',
          ...(where.trim() ? { baseUrl: where.trim() } : {}),
          ...(key.trim() ? { apiKey: key.trim() } : {}),
          ...(refresh ? { refresh: true } : {}),
        }),
        patience: LOOK_PATIENCE_MS,
      }, 'settings')
      if (mine !== lookSeq.current) return
      setServerModels(next.models)
      setModelsState('loaded')
      // 还没选模型（刚切到 OpenCode Go）时，先选清单里的第一个
      if (takeFirst) setModel((was) => (was !== '' ? was : next.models[0]?.id ?? ''))
    } catch (error) {
      if (mine !== lookSeq.current) return
      setModelsState('failed')
      setModelsError(error instanceof ApiError ? error.message : '读取 OpenCode Go 模型列表失败')
    }
  }

  const load = async (): Promise<void> => {
    setState('loading')
    setProblem('')
    setServerModels([])
    setModelsState('idle')
    try {
      const next = await request<SettingsView>('', { patience: 8000 }, 'settings')
      adopt(next)
      setState('idle')
      if (providerOf(next.provider) === 'opencode-go') void lookModels(next.baseUrl, '', false, next.model === '')
    } catch { setState('failed') }
  }
  useEffect(() => {
    if (!open) return
    box.current?.showModal()
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pickProvider = (next: ProviderId): void => {
    setProvider(next)
    setProblem('')
    setEffort('')
    setServerModels([])
    setModelsState('idle')
    setModelsError('')
    lookSeq.current += 1
    const preset = presetOf(next)
    if (next === 'deepseek') {
      setBaseUrl(preset.baseUrl)
      setModel(preset.models[0] ?? '')
    } else if (next === 'opencode-go') {
      setBaseUrl(preset.baseUrl)
      setModel('')
      void lookModels(preset.baseUrl, apiKey, false, true)
    }
    // 自定义：保留现有地址和模型，方便在它们的基础上改
  }

  const pickModel = (next: string): void => {
    setModel(next)
    setProblem('')
    const paired = provider === 'opencode-go' && serverModels.length > 0
      ? serverModels.find((one) => one.id === next)?.efforts ?? []
      : DEFAULT_EFFORTS[provider]
    if (effort !== '' && !paired.includes(effort)) setEffort('')
  }

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (model.trim() === '') {
      setProblem('请选择或填写模型')
      setState('failed')
      return
    }
    setState('saving')
    setProblem('')
    try {
      const next = await post<SettingsView>('/save', {
        provider,
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        reasoningEffort: effort,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      }, 'settings')
      adopt(next)
      setState('saved')
      if (providerOf(next.provider) === 'opencode-go') void lookModels(next.baseUrl, '')
    } catch { setState('failed') }
  }

  const close = (): void => {
    box.current?.close()
    setOpen(false)
  }

  const sameProvider = view !== null && providerOf(view.provider) === provider
  const preset = presetOf(provider)
  const efforts: readonly string[] = provider === 'opencode-go'
    ? serverModels.find((one) => one.id === model)?.efforts ?? []
    : DEFAULT_EFFORTS[provider]
  const deepseekModels = [...new Set([
    ...presetOf('deepseek').models,
    ...(view !== null && providerOf(view.provider) === 'deepseek' ? view.models : []),
    model,
  ].filter(Boolean))]
  const keyHint = provider === 'opencode-go' ? 'oc_sk_…' : 'sk-…'
  const status = problem !== ''
    ? problem
    : state === 'loading' ? '正在读取…' : state === 'saving' ? '正在保存…' : state === 'saved' ? '已保存。' : state === 'failed' ? '保存失败，请检查填写是否正确。' : '也可以在启动前设置 DEEPSEEK_API_KEY 或 OPENCODE_API_KEY 环境变量。'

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
            <p className="dt2-muted">独立版直接调用 OpenAI 兼容的模型接口，可以选 DeepSeek、OpenCode Go 或自己填接口。Key 只保存在这台电脑的数据目录里。</p>
            <label className="dt2-field">
              <span className="dt2-label">服务商</span>
              <select className="dt2-input" data-gr-input="provider" value={provider} disabled={state === 'saving'} onChange={({ target }) => pickProvider(providerOf(target.value))}>
                {PROVIDERS.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
              </select>
            </label>
            <label className="dt2-field">
              <span className="dt2-label">API Key {view?.hasKey && sameProvider ? '（已填写，留空则不修改）' : '（必填）'}</span>
              <input className="dt2-input" data-gr-input="api-key" type="password" autoComplete="off" value={apiKey} placeholder={view?.hasKey && sameProvider ? '留空保持原来的 Key' : keyHint} onChange={(event) => { setApiKey(event.target.value); setProblem('') }} />
            </label>
            <label className="dt2-field">
              <span className="dt2-label">接口地址</span>
              <input className="dt2-input" data-gr-input="base-url" value={baseUrl} placeholder={provider === 'custom' ? 'https://api.example.com/v1' : preset.baseUrl} onChange={(event) => { setBaseUrl(event.target.value); setProblem('') }} />
            </label>
            <label className="dt2-field">
              <span className="dt2-label">模型</span>
              {provider === 'opencode-go' && serverModels.length === 0 ? (
                <input className="dt2-input" data-gr-input="model" value={model} placeholder={modelsState === 'loading' ? '正在读取模型列表…' : 'deepseek-v4.1-flash'} onChange={(event) => pickModel(event.target.value)} />
              ) : provider === 'opencode-go' ? (
                <select className="dt2-input" data-gr-input="model" value={model} onChange={({ target }) => pickModel(target.value)}>
                  {model === '' && <option value="">请选择模型</option>}
                  {model !== '' && !serverModels.some(({ id }) => id === model) && <option value={model}>{model}（不在清单里）</option>}
                  {serverModels.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              ) : provider === 'deepseek' ? (
                <select className="dt2-input" data-gr-input="model" value={model} onChange={({ target }) => pickModel(target.value)}>
                  {model === '' && <option value="">请选择模型</option>}
                  {deepseekModels.map((id) => <option key={id} value={id}>{id}</option>)}
                </select>
              ) : (
                <input className="dt2-input" data-gr-input="model" value={model} placeholder="模型 ID" onChange={(event) => pickModel(event.target.value)} />
              )}
            </label>
            {provider === 'opencode-go' && (
              <div className="dt2-row">
                <button type="button" className="dt2-btn" data-gr-action="look-models" disabled={modelsState === 'loading'} onClick={() => { void lookModels(baseUrl, apiKey, true) }}>
                  {modelsState === 'loading' ? '读取中…' : serverModels.length > 0 ? '重新读取模型' : '读取模型列表'}
                </button>
                <p className={modelsState === 'failed' ? 'dt2-error' : 'dt2-muted'} role="status" data-gr-status="models">
                  {modelsState === 'failed' ? modelsError : modelsState === 'loaded' ? `读到 ${serverModels.length} 个模型。` : modelsState === 'loading' ? '正在读取 OpenCode Go 的模型…' : '模型列表从 OpenCode Go 读取。'}
                </p>
              </div>
            )}
            <label className="dt2-field">
              <span className="dt2-label">思考强度</span>
              <select className="dt2-input" data-gr-input="reasoning-effort" value={effort} disabled={state === 'saving'} onChange={({ target }) => { setEffort(target.value); setProblem('') }}>
                <option value="">模型默认</option>
                {effort !== '' && modelsState !== 'loading' && !efforts.includes(effort) && <option value={effort} disabled>{effortLabel(effort)}（当前模型不支持）</option>}
                {efforts.map((id) => <option key={id} value={id}>{effortLabel(id)}</option>)}
              </select>
            </label>
            <p className={problem !== '' || state === 'failed' ? 'dt2-error' : 'dt2-muted'} role="status" data-gr-status="main">{status}</p>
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
