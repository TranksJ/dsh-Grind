// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { SettingsButton } from '../src/client/standalone/settings.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface View {
  provider: string
  baseUrl: string
  model: string
  models: string[]
  reasoningEffort: string
  hasKey: boolean
  deepseekBaseUrl: string
}
const MODELS = [
  { id: 'ds-flash', name: 'DeepSeek Flash', efforts: ['low', 'high', 'max'], seesImages: true },
  { id: 'ds-pro', name: 'DeepSeek Pro', efforts: ['high', 'max'], seesImages: false },
]
let view: View
let posted: Record<string, unknown>[]
let looks: Record<string, unknown>[]
const root = { current: createRoot(document.createElement('div')) }

beforeEach(() => {
  view = { provider: 'deepseek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', models: ['deepseek-chat', 'deepseek-reasoner'], reasoningEffort: '', hasKey: false, deepseekBaseUrl: '' }
  posted = []
  looks = []
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')) }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST' && String(url).endsWith('/settings/models')) {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>
      looks.push(body)
      return Response.json({ ok: true, models: MODELS })
    }
    if (init?.method === 'POST' && String(url).endsWith('/settings/save')) {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>
      posted.push(body)
      view = {
        ...view,
        provider: body.provider as string,
        baseUrl: body.baseUrl as string,
        model: body.model as string,
        reasoningEffort: body.reasoningEffort as string,
        hasKey: Boolean(body.apiKey) || (view.hasKey && body.provider === view.provider),
      }
      return Response.json({ ok: true, ...view })
    }
    return Response.json({ ok: true, ...view })
  }))
  root.current = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => { await act(async () => root.current.unmount()); document.body.replaceChildren(); vi.unstubAllGlobals() })

const $ = <T extends HTMLElement>(selector: string): T => { const el = document.querySelector<T>(selector); if (!el) throw new Error(`no ${selector}`); return el }
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve() })
const show = async () => { await act(async () => root.current.render(<SettingsButton />)); await act(async () => $('[data-dt2-action="settings"]').click()); await flush() }
const choose = async (name: string, value: string) => act(async () => { const el = $<HTMLSelectElement>(`[data-gr-input="${name}"]`); el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); await Promise.resolve() })
const type = async (name: string, value: string) => act(async () => {
  const el = $<HTMLInputElement>(`[data-gr-input="${name}"]`)
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
})

it('选 OpenCode Go 会读取模型和思考档位；能改模型、选档位、填 Key 并保存', async () => {
  await show()
  expect($<HTMLSelectElement>('[data-gr-input="provider"]').value).toBe('deepseek')
  expect($<HTMLSelectElement>('[data-gr-input="model"]').value).toBe('deepseek-chat')

  await choose('provider', 'opencode-go')
  await flush()
  expect(looks[0]).toMatchObject({ provider: 'opencode-go', baseUrl: 'https://opencode.ai/inference/go/openai/v1' })
  expect($<HTMLSelectElement>('[data-gr-input="model"]').value).toBe('ds-flash')
  expect([...$<HTMLSelectElement>('[data-gr-input="reasoning-effort"]').options].map((one) => one.textContent)).toEqual(['模型默认', '低', '高', '最高'])

  await choose('model', 'ds-pro')
  await choose('reasoning-effort', 'max')
  await type('api-key', 'oc_sk_test')
  await act(async () => $<HTMLButtonElement>('button[type="submit"]').click())
  await flush()
  expect(posted[0]).toEqual({ provider: 'opencode-go', baseUrl: 'https://opencode.ai/inference/go/openai/v1', model: 'ds-pro', reasoningEffort: 'max', apiKey: 'oc_sk_test' })
  expect($('[data-gr-status="main"]').textContent).toBe('已保存。')
  expect($<HTMLSelectElement>('[data-gr-input="model"]').value).toBe('ds-pro')
})

it('换模型时原来档位不支持就回到模型默认；换服务商会换地址和模型', async () => {
  view = { ...view, provider: 'opencode-go', baseUrl: 'https://opencode.ai/inference/go/openai/v1', model: 'ds-flash', reasoningEffort: 'max', hasKey: true }
  await show()
  expect($<HTMLSelectElement>('[data-gr-input="model"]').value).toBe('ds-flash')
  expect($<HTMLSelectElement>('[data-gr-input="reasoning-effort"]').value).toBe('max')

  await choose('model', 'ds-pro')
  expect($<HTMLSelectElement>('[data-gr-input="reasoning-effort"]').value).toBe('max')
  await choose('provider', 'deepseek')
  expect($<HTMLSelectElement>('[data-gr-input="base-url"]').value).toBe('https://api.deepseek.com')
  expect($<HTMLSelectElement>('[data-gr-input="model"]').value).toBe('deepseek-chat')
  expect($('[data-gr-input="api-key"]').closest('label')!.textContent).toContain('必填')
})
