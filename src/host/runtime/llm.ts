/**
 * 直连 OpenAI 兼容的 chat/completions 接口（默认 DeepSeek）。
 * 支持流式文本、工具调用、图片输入；供模型循环和扫描件认字使用。
 */
import { randomUUID } from 'node:crypto'

import { DEFAULT_EFFORTS, effortLabel, isOpenCodeGo, providerName, providerOf } from '../../model/providers.js'
import { loadConfig, peekConfig } from './config.js'
import { fetchOpenCodeModels, opencodeSessionId } from './opencode.js'

export interface ToolCall {
  readonly id: string
  readonly name: string
  readonly arguments: string
}

export type MessageContent =
  | string
  | ({ readonly type: 'text'; readonly text: string } | { readonly type: 'image_url'; readonly image_url: { readonly url: string } })[]

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content?: MessageContent | null
  tool_calls?: readonly { id: string; type: 'function'; function: { name: string; arguments: string } }[]
  tool_call_id?: string
  name?: string
  reasoning_content?: string
}

export interface StreamText { readonly type: 'text'; readonly text: string }
export interface StreamReasoning { readonly type: 'reasoning'; readonly text: string }
export interface StreamToolCall { readonly type: 'tool_call'; readonly call: ToolCall }
export interface StreamDone { readonly type: 'done'; readonly finish: string; readonly usage?: { inputTokens: number; outputTokens: number } }
export type StreamEvent = StreamText | StreamReasoning | StreamToolCall | StreamDone

export class LlmHttpError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
  }
}

function endpoint(baseUrl: string): string {
  const clean = baseUrl.replace(/\/+$/, '')
  if (/\/chat\/completions$/.test(clean)) return clean
  return `${clean}/chat/completions`
}

async function errorOf(response: Response): Promise<LlmHttpError> {
  let detail = ''
  try { detail = (await response.text()).slice(0, 600) } catch { /* ignore */ }
  let message = `模型接口返回 HTTP ${response.status}`
  try {
    const parsed = JSON.parse(detail) as { error?: { message?: string } }
    if (parsed.error?.message) message = parsed.error.message
  } catch { if (detail) message = `${message}: ${detail}` }
  return new LlmHttpError(message, response.status)
}

/** 一次模型调用。传 `onEvent` 或直接迭代事件流。 */
export async function* streamChat(input: {
  readonly messages: readonly ChatMessage[]
  readonly tools?: readonly unknown[]
  readonly model?: string | undefined
  readonly reasoningEffort?: string | undefined
  readonly maxTokens?: number | undefined
  readonly temperature?: number | undefined
  readonly signal?: AbortSignal | undefined
}): AsyncGenerator<StreamEvent> {
  const config = await loadConfig()
  if (!config.apiKey) throw new LlmHttpError('还没有填写模型 API Key，请先点「设置」填写', 401)
  const body: Record<string, unknown> = {
    model: input.model ?? config.model,
    messages: input.messages,
    stream: true,
    ...(input.tools && input.tools.length > 0 ? { tools: input.tools, tool_choice: 'auto' } : {}),
    ...(input.maxTokens === undefined ? {} : { max_tokens: input.maxTokens }),
    ...(input.temperature === undefined ? {} : { temperature: input.temperature }),
    ...(input.reasoningEffort ? { reasoning_effort: input.reasoningEffort } : {}),
  }
  const response = await fetch(endpoint(config.baseUrl), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'text/event-stream',
      authorization: `Bearer ${config.apiKey}`,
      'user-agent': 'grind',
      ...(isOpenCodeGo(config.provider, config.baseUrl) ? { 'x-opencode-session': opencodeSessionId } : {}),
    },
    body: JSON.stringify(body),
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  })
  if (!response.ok) throw await errorOf(response)
  const type = response.headers.get('content-type') ?? ''
  if (!type.includes('text/event-stream') || !response.body) {
    const parsed = await response.json() as {
      choices?: { message?: { content?: string; reasoning_content?: string; tool_calls?: { id?: string; function?: { name?: string; arguments?: string } }[] }; finish_reason?: string }[]
      usage?: { prompt_tokens?: number; completion_tokens?: number }
    }
    const choice = parsed.choices?.[0]
    if (choice?.message?.reasoning_content) yield { type: 'reasoning', text: choice.message.reasoning_content }
    if (choice?.message?.content) yield { type: 'text', text: choice.message.content }
    for (const call of choice?.message?.tool_calls ?? []) {
      yield { type: 'tool_call', call: { id: call.id ?? `call_${randomUUID().slice(0, 8)}`, name: call.function?.name ?? '', arguments: call.function?.arguments ?? '{}' } }
    }
    yield { type: 'done', finish: choice?.finish_reason ?? 'stop', ...(parsed.usage ? { usage: { inputTokens: parsed.usage.prompt_tokens ?? 0, outputTokens: parsed.usage.completion_tokens ?? 0 } } : {}) }
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finish = 'stop'
  let usage: { inputTokens: number; outputTokens: number } | undefined
  const calls = new Map<number, { id: string; name: string; arguments: string }>()
  const flush = (): StreamEvent[] => {
    const events: StreamEvent[] = []
    for (const [index, call] of [...calls.entries()].sort((a, b) => a[0] - b[0])) {
      events.push({ type: 'tool_call', call: { id: call.id || `call_${index}`, name: call.name, arguments: call.arguments || '{}' } })
    }
    calls.clear()
    events.push({ type: 'done', finish, ...(usage ? { usage } : {}) })
    return events
  }
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const raw of lines) {
        const line = raw.trim()
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') continue
        let parsed: {
          choices?: { delta?: { content?: string | null; reasoning_content?: string | null; tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string } }[] }; finish_reason?: string | null }[]
          usage?: { prompt_tokens?: number; completion_tokens?: number }
        }
        try { parsed = JSON.parse(data) as typeof parsed } catch { continue }
        if (parsed.usage) usage = { inputTokens: parsed.usage.prompt_tokens ?? 0, outputTokens: parsed.usage.completion_tokens ?? 0 }
        const choice = parsed.choices?.[0]
        if (!choice) continue
        const delta = choice.delta
        if (delta?.reasoning_content) yield { type: 'reasoning', text: delta.reasoning_content }
        if (delta?.content) yield { type: 'text', text: delta.content }
        for (const part of delta?.tool_calls ?? []) {
          const index = part.index ?? 0
          const current = calls.get(index) ?? { id: '', name: '', arguments: '' }
          if (part.id) current.id = part.id
          if (part.function?.name) current.name += part.function.name
          if (part.function?.arguments) current.arguments += part.function.arguments
          calls.set(index, current)
        }
        if (choice.finish_reason) {
          finish = choice.finish_reason
          if (calls.size > 0) {
            for (const event of flush()) yield event
            finish = 'stop'
          }
        }
      }
    }
    for (const event of flush()) yield event
  } finally {
    reader.releaseLock()
  }
}

/** 解析完整回复文本（用于认字、定标题等非工具调用场景）。 */
export async function complete(input: {
  readonly messages: readonly ChatMessage[]
  readonly model?: string | undefined
  readonly maxTokens?: number | undefined
  readonly reasoningEffort?: string | undefined
  readonly signal?: AbortSignal | undefined
}): Promise<string> {
  let text = ''
  for await (const event of streamChat(input)) {
    if (event.type === 'text') text += event.text
  }
  return text
}

/** 当前配置用的服务商。启动时配置已经读过，同步问得到。 */
const currentProvider = (): ReturnType<typeof providerOf> => providerOf(peekConfig()?.provider ?? 'deepseek')

/** 提供给模型选择界面和扫描件选择器的本地模型目录。 */
export class LocalLlm {
  listProviders(): readonly { id: string; name: string }[] {
    const id = currentProvider()
    return [{ id, name: providerName(id) }]
  }

  async listModels(provider: string): Promise<readonly { id: string; name: string }[]> {
    const config = await loadConfig()
    if (provider === 'opencode-go') {
      try {
        const models = await fetchOpenCodeModels({ baseUrl: config.provider === 'opencode-go' ? config.baseUrl : undefined, apiKey: config.provider === 'opencode-go' ? config.apiKey : undefined })
        if (models.length > 0) return models.map(({ id, name }) => ({ id, name }))
      } catch { /* 没联上就用已经存下来的 */ }
    }
    return config.models.map((id) => ({ id, name: id }))
  }

  async resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<{
    id: string
    name: string
    inputModalities: readonly string[]
    defaultMaxTokens: number
    reasoning: { efforts: readonly { id: string; name: string }[]; defaultEffort?: string }
  }> {
    const id = providerOf(provider)
    const config = await loadConfig()
    let effortIds: readonly string[] = DEFAULT_EFFORTS[id]
    let name = model
    let seesImages = true
    if (id === 'opencode-go') {
      try {
        const models = await fetchOpenCodeModels({ baseUrl: config.provider === 'opencode-go' ? config.baseUrl : undefined, apiKey: config.provider === 'opencode-go' ? config.apiKey : undefined })
        const found = models.find((one) => one.id === model)
        if (found) {
          effortIds = found.efforts
          name = found.name
          seesImages = found.seesImages
        }
      } catch { /* 没联上就按通用档位 */ }
    }
    return {
      id: model,
      name,
      inputModalities: seesImages ? ['text', 'image'] : ['text'],
      defaultMaxTokens: 8192,
      reasoning: {
        efforts: effortIds.map((one) => ({ id: one, name: effortLabel(one) })),
        ...(id === 'deepseek' ? { defaultEffort: 'medium' } : {}),
      },
    }
  }

  async defaultSelection(): Promise<{ provider: string; model: string }> {
    const config = await loadConfig()
    return { provider: providerOf(config.provider), model: config.model }
  }
}

export interface IncomingUserMessage {
  readonly id: string
  readonly role: 'user'
  readonly content: readonly { readonly type: 'text'; readonly text: string }[]
  readonly source: { readonly kind: string; readonly [key: string]: unknown }
}

export function createUserMessage(input: {
  readonly content: readonly { readonly type: 'text'; readonly text: string }[]
  readonly source: { readonly kind: string; readonly [key: string]: unknown }
}): IncomingUserMessage {
  return { id: `msg-${randomUUID()}`, role: 'user', content: input.content, source: input.source }
}
