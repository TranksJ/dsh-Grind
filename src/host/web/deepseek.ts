/**
 * 直连 DeepSeek 的网页搜索和网页抓取（按次计费，用本机设置里的 API Key）。
 * 接口说明：https://api-docs.deepseek.com/zh-cn/guides/search
 */
import type { Context } from '../runtime/context.js'
import { apiKey, deepseekBase } from '../runtime/config.js'
import { z } from 'zod'

export type WebTrouble = 'no-key' | 'no-balance' | 'busy' | 'refused' | 'failed'
export class DeepSeekError extends Error { constructor(readonly code: WebTrouble) { super(code) } }

export interface Hit { readonly title: string; readonly url: string; readonly about: string; readonly text: string; readonly date?: string | undefined }
export interface DeepSeekWeb {
  ready(): Promise<boolean>
  search(query: string, signal: AbortSignal): Promise<Hit[]>
  read(url: string, signal: AbortSignal): Promise<{ readonly title: string; readonly text: string }>
}

const PATIENCE = 30_000
const MOST_BYTES = 12 * 1024 * 1024
const COUNT = 10
const Found = z.object({ results: z.array(z.object({
  title: z.string(), url: z.string(), snippet: z.string().catch(''), summary: z.string().catch(''), content: z.string().catch(''), date: z.string().nullable().catch(null),
})) })
const Read = z.object({ title: z.string().catch(''), content: z.string() })
const troubleOf = (status: number): WebTrouble =>
  status === 401 ? 'no-key' : status === 402 ? 'no-balance' : status === 429 || status === 503 ? 'busy' : status === 400 || status === 403 || status === 404 ? 'refused' : 'failed'

export function hostDeepSeek(_ctx: Context, send: typeof fetch = fetch): DeepSeekWeb {
  async function ask<T>(path: 'search' | 'fetch', body: object, shape: z.ZodType<T>, outer: AbortSignal): Promise<T> {
    const key = await apiKey()
    if (!key) throw new DeepSeekError('no-key')
    const signal = AbortSignal.any([outer, AbortSignal.timeout(PATIENCE)])
    let response: Response
    try {
      response = await send(`${deepseekBase()}/v1/tools/${path}`, {
        method: 'POST', redirect: 'error', body: JSON.stringify(body), signal,
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'grind' },
      })
    } catch { throw new DeepSeekError('failed') }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      throw new DeepSeekError(troubleOf(response.status))
    }
    try {
      const raw = await response.text()
      if (raw.length > MOST_BYTES) throw new Error('too large')
      return shape.parse(JSON.parse(raw))
    } catch { throw new DeepSeekError('failed') }
  }
  return {
    async ready() {
      return (await apiKey()) !== undefined
    },
    async search(query, signal) {
      const { results } = await ask('search', { type: 'text', query, count: COUNT, need_content: true }, Found, signal)
      return results.flatMap(({ title, url, snippet, summary, content, date }) =>
        /^https?:\/\//i.test(url) ? [{ title: title.trim() || url, url, about: (snippet || summary).trim(), text: content, ...(date ? { date } : {}) }] : [])
    },
    async read(url, signal) {
      const { title, content } = await ask('fetch', { url }, Read, signal)
      return { title: title.trim(), text: content }
    },
  }
}
