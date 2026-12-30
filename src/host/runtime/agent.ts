/**
 * 独立模型循环：每个会话一个本地 Agent，管理消息队列、系统提示、工具调用与持久化。
 * 沿用原业务模块用到的 Agent 形状（id/status/steer/followup/cancel/model/session）以及 session/event 事件。
 */
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

import type { AppContext } from './context.js'
import type { GrindConfig } from './config.js'
import { loadConfig, peekConfig } from './config.js'
import { defaultPickOf, providerOf } from '../../model/providers.js'
import { createUserMessage, streamChat, LlmHttpError } from './llm.js'
import type { ChatMessage, IncomingUserMessage, MessageContent } from './llm.js'
import { dataPath } from './paths.js'
import type { SystemPromptService } from './prompt.js'
import type { ToolDefinition, ToolsHub, ToolRunContext } from './tools.js'

export interface ModelPick {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string | undefined
}

export interface AgentModelSwitch {
  current(): ModelPick
  select(next: ModelPick): void
}

export interface DisplayMessage {
  readonly id: string
  readonly role: 'user' | 'assistant' | 'error' | 'notice'
  readonly text: string
  readonly at: string
  readonly live?: boolean
}

interface SessionRecord {
  readonly id: string
  readonly history: ChatMessage[]
  readonly display: DisplayMessage[]
  readonly model?: ModelPick | undefined
}

interface Queued {
  readonly message: IncomingUserMessage
  readonly seq: number
}

const MAX_STEPS = 24

export class LocalAgent {
  readonly id: string
  readonly #runtime: AgentRuntime
  readonly #events: AppContext
  readonly #prompt: SystemPromptService
  readonly #tools: ToolsHub
  #history: ChatMessage[]
  #display: DisplayMessage[]
  #status: 'idle' | 'running' = 'idle'
  #pendingNextStep: Queued[] = []
  #pendingNextTurn: Queued[] = []
  #abort: AbortController | undefined
  #seq = 0
  #enqueued = 0
  #modelPick: ModelPick
  #streaming: string | undefined
  #runPromise: Promise<void> | undefined
  #saveChain: Promise<void> = Promise.resolve()

  readonly model: AgentModelSwitch
  readonly session: { readonly id: string; readonly header: { readonly cwd: string } }
  readonly inbox = { nextTurn: [] as IncomingUserMessage[], nextStep: [] as IncomingUserMessage[] }

  constructor(runtime: AgentRuntime, id: string, record: SessionRecord, defaultModel: ModelPick) {
    this.id = id
    this.#runtime = runtime
    this.#events = runtime.ctx
    this.#prompt = runtime.prompt
    this.#tools = runtime.tools
    this.#history = record.history ?? []
    this.#display = record.display ?? []
    this.#modelPick = record.model ?? defaultModel
    this.session = { id, header: { cwd: dataPath('notes') } }
    this.model = {
      current: () => this.#modelPick,
      select: (next: ModelPick) => {
        this.#modelPick = { provider: next.provider, model: next.model, ...(next.reasoningEffort === undefined ? {} : { reasoningEffort: next.reasoningEffort }) }
        void this.save()
      },
    }
  }

  get status(): 'idle' | 'running' { return this.#status }
  get streaming(): string | undefined { return this.#streaming }
  snapshot(): { messages: DisplayMessage[]; running: boolean; streaming: string | undefined } {
    return { messages: [...this.#display], running: this.#status === 'running', streaming: this.#streaming }
  }

  /** 把一条新的用户说法放进队列。`steer` 下一步就插进去，`followup` 等这一轮做完。 */
  steer(message: IncomingUserMessage): void { this.#enqueue(message, 'step') }
  followup(message: IncomingUserMessage): void { this.#enqueue(message, 'turn') }

  #enqueue(message: IncomingUserMessage, where: 'step' | 'turn'): void {
    this.#enqueued += 1
    const queued: Queued = { message, seq: this.#enqueued }
    if (where === 'step') this.#pendingNextStep.push(queued)
    else this.#pendingNextTurn.push(queued)
    this.inbox.nextStep = this.#pendingNextStep.map(({ message: one }) => one)
    this.inbox.nextTurn = this.#pendingNextTurn.map(({ message: one }) => one)
    this.#emit({ type: 'agent/inbox/spliced', data: { inserted: [message] } })
    if (this.#status === 'idle') void this.#start()
  }

  cancel(_reason: { kind: string } = { kind: 'user' }, options: { keepInbox?: boolean } = {}): void {
    if (!options.keepInbox) {
      this.#pendingNextStep = []
      this.#pendingNextTurn = []
      this.inbox.nextStep = []
      this.inbox.nextTurn = []
    }
    this.#abort?.abort(new Error('cancelled by user'))
  }

  #emit(event: { type: string; seq?: number; data?: unknown }): void {
    const withSeq = { seq: event.seq ?? ++this.#seq, type: event.type, data: event.data ?? {} }
    this.#events.emit('session/event', this, withSeq)
  }

  #start(): Promise<void> {
    if (this.#runPromise) return this.#runPromise
    this.#runPromise = this.#run().finally(() => {
      this.#runPromise = undefined
      if (this.#status === 'idle' && (this.#pendingNextStep.length > 0 || this.#pendingNextTurn.length > 0)) void this.#start()
    })
    return this.#runPromise
  }

  #take(which: 'step' | 'turn'): IncomingUserMessage[] {
    const source = which === 'step' ? this.#pendingNextStep : this.#pendingNextTurn
    const list = source.splice(0).sort((a, b) => a.seq - b.seq).map(({ message }) => message)
    if (which === 'step') this.inbox.nextStep = this.#pendingNextStep.map(({ message }) => message)
    else this.inbox.nextTurn = this.#pendingNextTurn.map(({ message }) => message)
    return list
  }

  #textOf(message: IncomingUserMessage): string {
    return message.content.map((block) => block.type === 'text' ? block.text : '').join('\n').trim()
  }

  /** 用户消息进入对话历史，发事件，并在模型看之前跑一遍 pre-step（复习答题在那一头记下）。 */
  async #admit(messages: readonly IncomingUserMessage[]): Promise<void> {
    if (messages.length === 0) return
    for (const message of messages) {
      this.#emit({ type: 'user/message', data: { source: message.source, message } })
      const text = this.#textOf(message)
      if (text.length > 0) {
        this.#history.push({ role: 'user', content: text })
        this.#display.push({ id: message.id, role: 'user', text, at: new Date().toISOString() })
      }
    }
    const decision = await this.#events.emitWaterfall(
      'agent/pre-step',
      { agent: this, messages },
      { kind: 'enter', messages } as { kind: string; messages: IncomingUserMessage[] },
    )
    if (decision.kind !== 'enter') {
      // 被拒下的消息不能再留在历史里。先按原样删掉刚加进去的文本。
      for (const message of messages) {
        const text = this.#textOf(message)
        if (!text) continue
        const at = this.#history.findIndex((entry) => entry.role === 'user' && entry.content === text)
        if (at >= 0) this.#history.splice(at, 1)
        const shown = this.#display.findIndex((entry) => entry.id === message.id)
        if (shown >= 0) this.#display.splice(shown, 1)
      }
    }
    this.#broadcast('update')
  }

  async #run(): Promise<void> {
    if (this.#status === 'running') return
    this.#status = 'running'
    this.#broadcast('update')
    try {
      // 一次「轮」由 followup 攒下的消息开始；steer 进来的消息可以插在下一步前面。
      while (true) {
        let turnInput = this.#take('turn')
        const stepInput = this.#take('step')
        if (turnInput.length === 0 && stepInput.length === 0) break
        turnInput = [...turnInput, ...stepInput]
        if (turnInput.length > 0) await this.#admit(turnInput)
        await this.#runTurn()
        if (this.#pendingNextTurn.length > 0 || this.#pendingNextStep.length > 0) continue
        break
      }
    } finally {
      this.#status = 'idle'
      this.#streaming = undefined
      this.#abort = undefined
      await this.save()
      this.#broadcast('update')
    }
  }

  async #runTurn(): Promise<void> {
    const controller = new AbortController()
    this.#abort = controller
    let aborted = false

    try {
      for (let step = 0; step < MAX_STEPS; step += 1) {
        if (controller.signal.aborted) { aborted = true; break }
        // 中途 steer 进来的消息，在这一步开始前补进历史。
        const mid = this.#take('step')
        if (mid.length > 0) await this.#admit(mid)

        const assembled = this.#prompt.assemble(this.id)
        const tools = this.#visibleTools()
        const toolSpecs = tools.map((tool) => ({
          type: 'function' as const,
          function: { name: tool.name, description: tool.description, parameters: tool.parameters },
        }))
        const messages: ChatMessage[] = [
          { role: 'system', content: assembled.system },
          ...this.#history,
        ]
        const pick = this.#modelPick
        let text = ''
        let reasoning = ''
        const toolCalls: { id: string; name: string; arguments: string }[] = []
        let finish = 'stop'
        let finishedOk = false
        this.#streaming = ''
        try {
          for await (const event of streamChat({
            messages,
            tools: toolSpecs,
            model: pick.model,
            ...(pick.reasoningEffort === undefined ? {} : { reasoningEffort: pick.reasoningEffort }),
            signal: controller.signal,
          })) {
            if (event.type === 'text') {
              text += event.text
              this.#streaming = text
              this.#emit({ type: 'assistant/delta', data: { text: event.text } })
              this.#broadcast('update')
            } else if (event.type === 'reasoning') {
              reasoning += event.text
            } else if (event.type === 'tool_call') {
              toolCalls.push({ id: event.call.id, name: event.call.name, arguments: event.call.arguments })
            } else if (event.type === 'done') {
              finish = event.finish
              finishedOk = true
            }
          }
        } catch (error) {
          if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
            aborted = true
            text = ''
            toolCalls.length = 0
            finishedOk = false
          } else {
            const message = error instanceof LlmHttpError ? error.message : error instanceof Error ? error.message : String(error)
            this.#display.push({ id: `err-${randomUUID()}`, role: 'error', text: `模型请求失败：${message}`, at: new Date().toISOString() })
            this.#streaming = undefined
            this.#emit({ type: 'turn/end', data: { reason: { kind: 'error' } } })
            this.#broadcast('update')
            await this.save()
            return
          }
        }
        this.#streaming = undefined
        if (aborted || !finishedOk) break

        if (text.trim().length > 0) {
          this.#display.push({ id: `asst-${randomUUID()}`, role: 'assistant', text, at: new Date().toISOString() })
        }
        if (toolCalls.length === 0) {
          if (text.length > 0 || reasoning.length > 0) {
            this.#history.push({
              role: 'assistant',
              content: text,
              ...(reasoning.length > 0 ? { reasoning_content: reasoning } : {}),
            })
          }
          this.#emit({ type: 'turn/end', data: { reason: { kind: finish === 'length' ? 'max-tokens' : 'completed' } } })
          this.#broadcast('update')
          await this.save()
          return
        }

        // 有工具调用：先把带 tool_calls 的助手消息写进历史
        this.#history.push({
          role: 'assistant',
          content: text.length > 0 ? text : null,
          tool_calls: toolCalls.map((call) => ({
            id: call.id,
            type: 'function' as const,
            function: { name: call.name, arguments: call.arguments },
          })),
          ...(reasoning.length > 0 ? { reasoning_content: reasoning } : {}),
        })
        for (const call of toolCalls) {
          if (controller.signal.aborted) { aborted = true; break }
          const args = this.#parseArgs(call.arguments)
          this.#emit({ type: 'tool/call', data: { callId: call.id, name: call.name, arguments: call.arguments } })
          let resultText = ''
          let isError = false
          let imageData: { mediaType: string; base64: string } | undefined
          if ('error' in args) {
            isError = true
            resultText = `Error: ${args.error}`
          } else {
            try {
              const value = await this.#tools.execute(call.name, args.value, this, controller.signal)
              resultText = typeof value === 'string' ? value : JSON.stringify(value ?? null)
              if (value && typeof value === 'object' && !Array.isArray(value)) {
                const maybe = (value as { imageData?: unknown }).imageData
                if (maybe && typeof maybe === 'object') {
                  const one = maybe as { mediaType?: unknown; base64?: unknown }
                  if (typeof one.mediaType === 'string' && typeof one.base64 === 'string') imageData = { mediaType: one.mediaType, base64: one.base64 }
                }
              }
            } catch (error) {
              isError = true
              const message = error instanceof Error ? error.message : String(error)
              resultText = `Error: ${message}`
              this.#events.logger.debug(`[grind] tool ${call.name} failed: ${message}`)
            }
          }
          this.#emit({
            type: 'tool/result',
            data: { message: { toolCallId: call.id, isError, source: { callId: call.id }, content: [{ type: 'text', text: resultText }] } },
          })
          this.#history.push({ role: 'tool', tool_call_id: call.id, name: call.name, content: resultText })
          if (imageData) {
            // OpenAI 兼容接口的工具消息不能直接带图；把图作为紧随其后的用户消息交给模型看。
            this.#history.push({
              role: 'user',
              content: [
                { type: 'text', text: 'The tool returned a picture. Look at it before continuing.' },
                { type: 'image_url', image_url: { url: `data:${imageData.mediaType};base64,${imageData.base64}` } },
              ],
            })
          }
        }
        this.#broadcast('update')
        if (aborted) break
      }

      if (aborted) {
        this.#emit({ type: 'turn/end', data: { reason: { kind: 'aborted' } } })
      } else {
        // 步数用完了还没结束
        this.#display.push({ id: `notice-${randomUUID()}`, role: 'notice', text: '这一轮工具调用太多，先停在这里。可以再发一句话让它继续。', at: new Date().toISOString() })
        this.#emit({ type: 'turn/end', data: { reason: { kind: 'completed' } } })
      }
      this.#broadcast('update')
      await this.save()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.#events.logger.warn(`[grind] agent ${this.id} failed: ${message}`)
      this.#display.push({ id: `err-${randomUUID()}`, role: 'error', text: `出错了：${message}`, at: new Date().toISOString() })
      this.#emit({ type: 'turn/end', data: { reason: { kind: 'error' } } })
      this.#broadcast('update')
      await this.save()
    } finally {
      this.#abort = undefined
    }
  }

  #parseArgs(raw: string): { value: unknown } | { error: string } {
    const text = raw.trim()
    if (text === '') return { value: {} }
    try {
      const value = JSON.parse(text) as unknown
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return { value: {} }
      return { value }
    } catch (error) {
      return { error: `arguments is not valid JSON (${error instanceof Error ? error.message : 'parse failed'})` }
    }
  }

  #visibleTools(): ToolDefinition[] {
    const all = this.#tools.getAll(this)
    return all.filter((tool) => this.#tools.blocked(tool.name, this) === undefined)
  }

  #broadcast(kind: 'update'): void {
    this.#events.emit('chat/changed', { sessionId: this.id, running: this.#status === 'running' })
    // 白板等界面靠这个信号重新读状态；与 DSH 的 session 投影 rev 意思相同。
    this.#events.emit('board/signal', this.id)
  }

  async save(): Promise<void> {
    const record: SessionRecord = {
      id: this.id,
      history: this.#history,
      display: this.#display,
      model: this.#modelPick,
    }
    const file = dataPath('sessions', `${this.id}.json`)
    this.#saveChain = this.#saveChain.then(async () => {
      await mkdir(dirname(file), { recursive: true, mode: 0o700 })
      const temp = `${file}.${process.pid}.part`
      await writeFile(temp, JSON.stringify(record), { encoding: 'utf8', mode: 0o600 })
      await rename(temp, file)
    }).catch((error) => { this.#events.logger.warn(`[grind] could not save session ${this.id}: ${String(error)}`) })
    await this.#saveChain
  }
}

export interface CreateAgentOptionsLike {
  readonly sessionId: string
  readonly meta?: { readonly cwd?: string; readonly origin?: string; readonly agentPreset?: string }
  readonly agentOptions?: ModelPick | undefined
  readonly setup?: unknown
}

export class AgentRuntime {
  readonly #agents = new Map<string, LocalAgent>()
  readonly #defaultModel: () => Promise<ModelPick>
  #config: GrindConfig | undefined

  constructor(readonly ctx: AppContext, readonly prompt: SystemPromptService, readonly tools: ToolsHub, private readonly configLoader: () => Promise<GrindConfig> = loadConfig) {
    this.#defaultModel = async (): Promise<ModelPick> => {
      const config = await this.configLoader()
      return defaultPickOf(config)
    }
  }

  async open(): Promise<this> {
    this.#config = await this.configLoader()
    await this.#loadAll()
    return this
  }

  /** 设置里换了服务商、模型或档位后，让本进程里记着的默认配置跟上。 */
  async reloadConfig(): Promise<void> {
    this.#config = await this.configLoader()
  }

  /** 原来用默认模型开的课，跟着新的设置走；单独选过模型的课不动。 */
  followDefault(before: ModelPick, after: ModelPick): void {
    if (before.provider === after.provider && before.model === after.model && before.reasoningEffort === after.reasoningEffort) return
    for (const agent of this.#agents.values()) {
      const current = agent.model.current()
      if (current.provider === before.provider && current.model === before.model && current.reasoningEffort === before.reasoningEffort) {
        agent.model.select(after)
      }
    }
  }

  async #loadAll(): Promise<void> {
    try {
      const folder = dataPath('sessions')
      const names = await readdir(folder)
      for (const name of names) {
        if (!name.endsWith('.json')) continue
        const id = name.slice(0, -5)
        try { await this.ensure(id) } catch { /* 坏文件跳过 */ }
      }
    } catch { /* 还没有会话目录 */ }
  }

  /** 默认模型是什么（DSH 的 `agentDefaultModel`）。 */
  currentDefault(): ModelPick {
    const config = peekConfig() ?? this.#config
    if (config) return defaultPickOf(config)
    return { provider: providerOf(undefined), model: 'deepseek-chat' }
  }

  get(id: string): LocalAgent | undefined {
    return this.#agents.get(id)
  }

  list(): readonly LocalAgent[] {
    return [...this.#agents.values()]
  }

  async ensure(id: string): Promise<LocalAgent> {
    const existing = this.#agents.get(id)
    if (existing) return existing
    let record: SessionRecord = { id, history: [], display: [] }
    try {
      const raw = JSON.parse(await readFile(dataPath('sessions', `${id}.json`), 'utf8')) as SessionRecord
      if (raw && typeof raw === 'object') record = { id, history: Array.isArray(raw.history) ? raw.history : [], display: Array.isArray(raw.display) ? raw.display : [], ...(raw.model ? { model: raw.model } : {}) }
    } catch { /* 新会话 */ }
    const defaultModel = await this.#defaultModel()
    const agent = new LocalAgent(this, id, record, defaultModel)
    this.#agents.set(id, agent)
    this.ctx.emit('agent/created', { agent })
    return agent
  }

  /** 为课程创建自己的会话（原宿主 `agents.create`）。这里只需要一个带模型选择的空 Agent。 */
  async create(options: CreateAgentOptionsLike): Promise<{ agent: LocalAgent; dispose: () => Promise<void> }> {
    const agent = await this.ensure(options.sessionId)
    if (options.agentOptions) agent.model.select(options.agentOptions)
    return {
      agent,
      dispose: async () => {
        agent.cancel({ kind: 'user' })
        this.#agents.delete(options.sessionId)
        this.ctx.emit('agent/disposed', { agent })
        this.ctx.emit('session/disposed', { id: options.sessionId })
      },
    }
  }

  /** 供别处发用户消息。 */
  async userMessage(sessionId: string, text: string, source: { kind: string } = { kind: 'user' }): Promise<LocalAgent> {
    const agent = await this.ensure(sessionId)
    const message = createUserMessage({ content: [{ type: 'text', text }], source })
    agent.followup(message)
    return agent
  }

  async dispose(): Promise<void> {
    for (const [id, agent] of [...this.#agents]) {
      agent.cancel({ kind: 'user' })
      await agent.save().catch(() => undefined)
      this.#agents.delete(id)
      this.ctx.emit('agent/disposed', { agent })
      this.ctx.emit('session/disposed', { id })
    }
  }
}

export function messageContentText(content: MessageContent | null | undefined): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.map((block) => block.type === 'text' ? block.text : '').join('\n')
}

export { createUserMessage }
export type { ToolRunContext }
