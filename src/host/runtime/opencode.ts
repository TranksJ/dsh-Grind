/**
 * 从 OpenCode Go 拉模型列表：`GET https://opencode.ai/inference/go/v1/models`。
 * 只留能上课的对话模型，带上各家支持的思考档位和收不收图片。
 */
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

import { openCodeModelsUrl } from '../../model/providers.js'

export interface OpenCodeModel {
  readonly id: string
  readonly name: string
  readonly efforts: readonly string[]
  readonly seesImages: boolean
}

export class OpenCodeModelsError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
  }
}

/** Go 要求每个请求带一个稳定的会话号，路由和缓存都靠它。 */
export const opencodeSessionId = `ses_${randomUUID().replaceAll('-', '')}`

export const opencodeHeaders = (apiKey?: string): Record<string, string> => ({
  accept: 'application/json',
  'user-agent': 'grind',
  'x-opencode-session': opencodeSessionId,
  ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
})

const ResponseSchema = z.object({
  data: z.array(z.object({
    id: z.string().min(1),
    name: z.string().optional(),
    type: z.string().optional(),
    capabilities: z.object({
      reasoning: z.object({ supported: z.boolean().optional(), effort: z.array(z.string()).optional() }).optional(),
    }).optional(),
    modalities: z.object({ input: z.array(z.string()).optional() }).optional(),
  })),
})

export function parseOpenCodeModels(raw: unknown): readonly OpenCodeModel[] {
  const parsed = ResponseSchema.parse(raw)
  return parsed.data
    .filter((one) => (one.type ?? 'chat') === 'chat')
    .map((one) => {
      const reasoning = one.capabilities?.reasoning
      const efforts = reasoning?.supported === false ? [] : [...new Set(reasoning?.effort ?? [])]
      return {
        id: one.id,
        name: one.name ?? one.id,
        efforts,
        seesImages: (one.modalities?.input ?? []).some((kind) => kind.startsWith('image/')),
      }
    })
}

const CACHE_MS = 5 * 60_000
let cache: { readonly key: string; readonly at: number; readonly models: readonly OpenCodeModel[] } | undefined

export function clearOpenCodeModelsCache(): void {
  cache = undefined
}

export async function fetchOpenCodeModels(
  options: { readonly baseUrl?: string | undefined; readonly apiKey?: string | undefined; readonly force?: boolean | undefined } = {},
  send: typeof fetch = fetch,
): Promise<readonly OpenCodeModel[]> {
  const url = openCodeModelsUrl(options.baseUrl ?? '')
  const key = `${url}\n${options.apiKey ?? ''}`
  if (!options.force && cache && cache.key === key && Date.now() - cache.at < CACHE_MS) return cache.models

  let response: Response
  try {
    response = await send(url, { headers: opencodeHeaders(options.apiKey), signal: AbortSignal.timeout(15_000) })
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    throw new OpenCodeModelsError(timedOut ? '读取 OpenCode Go 模型列表超时' : '连不上 OpenCode Go，请检查网络')
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new OpenCodeModelsError(`OpenCode Go 不接受这个 API Key（HTTP ${response.status}）`, response.status)
    }
    throw new OpenCodeModelsError(`读取 OpenCode Go 模型列表失败（HTTP ${response.status}）`, response.status)
  }
  let raw: unknown
  try {
    raw = await response.json()
  } catch {
    throw new OpenCodeModelsError('OpenCode Go 返回的模型列表读不懂')
  }
  let models: readonly OpenCodeModel[]
  try {
    models = parseOpenCodeModels(raw)
  } catch {
    throw new OpenCodeModelsError('OpenCode Go 返回的模型列表读不懂')
  }
  cache = { key, at: Date.now(), models }
  return models
}
