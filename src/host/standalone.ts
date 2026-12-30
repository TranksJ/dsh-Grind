#!/usr/bin/env node
/**
 * 独立版入口：在本机起一个 HTTP 服务，浏览器打开就能用。
 * - 不需要 DSH 桌面端，也不依赖任何 @deepseek-ai 运行时包。
 * - 数据默认放在 ~/.grind，可用 GRIND_HOME 改。
 * - 模型接口默认 DeepSeek，可在页面右上角「设置」里填 Key / 地址 / 模型，或设环境变量 DEEPSEEK_API_KEY。
 */
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

import { apply } from './index.js'
import { AppContext } from './runtime/context.js'
import type { WebRoute, WebServerLike } from './runtime/context.js'
import { loadConfig, saveConfig } from './runtime/config.js'
import { LocalLlm } from './runtime/llm.js'
import { SystemPromptService } from './runtime/prompt.js'
import { DomainFacility } from './runtime/storage.js'
import { ToolsHub } from './runtime/tools.js'
import { AgentRuntime } from './runtime/agent.js'
import { createUserMessage } from './runtime/llm.js'
import { SAFE_KEY } from '../model/schema.js'

export interface StandaloneOptions {
  readonly port?: number
  readonly host?: string
  readonly quiet?: boolean
}

const ChatSend = z.object({ sessionId: z.string().regex(SAFE_KEY), text: z.string().trim().min(1).max(4000) })
const SessionId = z.string().regex(SAFE_KEY)
const SettingsBody = z.object({
  baseUrl: z.string().trim().max(500).optional(),
  apiKey: z.string().max(500).optional(),
  model: z.string().trim().max(200).optional(),
  models: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  clearKey: z.boolean().optional(),
}).strict()

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readJson(req: IncomingMessage, limit = 64 * 1024): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk as Buffer
    size += buf.length
    if (size > limit) throw new Error('body too large')
    chunks.push(buf)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as unknown } catch { return undefined }
}

const PAGE = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grind · 学习</title>
<style>
  html, body, #root { height: 100%; margin: 0; }
  body { background: #f5f6f8; color: #182033; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif; }
  :root {
    --dsw-static-deepseek-500: #4176e6;
    --dsw-static-deepseek-600: #2f5fd0;
    --dt2-accent: #4176e6;
  }
</style>
</head>
<body>
<div id="root"></div>
<script src="/app.js"></script>
</body>
</html>`

class StandaloneWeb {
  readonly #routes: WebRoute[] = []
  readonly #sse = new Set<ServerResponse>()
  readonly #rev = new Map<string, number>()
  readonly #ctx: AppContext
  readonly #agents: AgentRuntime
  readonly #root: URL
  #server: ReturnType<typeof createServer> | undefined

  constructor(ctx: AppContext, agents: AgentRuntime, root: URL) {
    this.#ctx = ctx
    this.#agents = agents
    this.#root = root
  }

  get server(): WebServerLike { return { register: (route) => this.register(route) } }

  register(route: WebRoute): () => void {
    this.#routes.push(route)
    this.#routes.sort((a, b) => b.path.length - a.path.length)
    return () => {
      const at = this.#routes.indexOf(route)
      if (at >= 0) this.#routes.splice(at, 1)
    }
  }

  broadcast(sessionId: string, kind: 'board' | 'chat'): void {
    const rev = (this.#rev.get(sessionId) ?? 0) + 1
    this.#rev.set(sessionId, rev)
    const payload = `data: ${JSON.stringify({ sessionId, rev, kind })}\n\n`
    for (const res of [...this.#sse]) {
      try { res.write(payload) } catch { this.#sse.delete(res) }
    }
  }

  async listen(port: number, host: string): Promise<string> {
    this.#registerStandalone()
    const server = createServer((req, res) => { void this.#handle(req, res) })
    this.#server = server
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, host, () => resolve())
    })
    const address = server.address()
    const actual = typeof address === 'object' && address ? address.port : port
    return `http://${host}:${actual}`
  }

  async close(): Promise<void> {
    for (const res of this.#sse) { try { res.end() } catch { /* ignore */ } }
    this.#sse.clear()
    await new Promise<void>((resolve) => { if (this.#server) this.#server.close(() => resolve()); else resolve() })
  }

  #registerStandalone(): void {
    // 设置：读写本机模型配置（不回传 Key）
    this.register({
      kind: 'prefix', path: '/diagnostic-tutor/settings', auth: 'anonymous',
      handler: async (req, res) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        const path = url.pathname.replace('/diagnostic-tutor/settings', '')
        if (req.method === 'GET' && (path === '' || path === '/')) {
          const config = await loadConfig()
          return sendJson(res, 200, { ok: true, baseUrl: config.baseUrl, model: config.model, models: config.models, hasKey: config.apiKey.length > 0, deepseekBaseUrl: config.deepseekBaseUrl ?? '' })
        }
        if (req.method === 'POST' && path === '/save') {
          const parsed = SettingsBody.safeParse(await readJson(req))
          if (!parsed.success) return sendJson(res, 400, { ok: false, error: { code: 'invalid-input', message: parsed.error.issues.map((i) => i.message).join('; ') } })
          const patch = { ...parsed.data }
          if (patch.clearKey === true) patch.apiKey = ''
          else if (patch.apiKey === '' || patch.apiKey === undefined) delete patch.apiKey
          if ('models' in patch && patch.models && patch.models.length === 0) delete patch.models
          const config = await saveConfig(patch as Parameters<typeof saveConfig>[0])
          return sendJson(res, 200, { ok: true, baseUrl: config.baseUrl, model: config.model, models: config.models, hasKey: config.apiKey.length > 0, deepseekBaseUrl: config.deepseekBaseUrl ?? '' })
        }
        sendJson(res, 404, { ok: false, error: { code: 'not-found', message: 'no such route' } })
      },
    })

    // 聊天：发消息、读消息列表（界面轮询或 SSE 后刷新）
    this.register({
      kind: 'prefix', path: '/diagnostic-tutor/chat', auth: 'anonymous',
      handler: async (req, res) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        const path = url.pathname.replace('/diagnostic-tutor/chat', '')
        if (req.method === 'GET' && path === '/messages') {
          const parsed = SessionId.safeParse(url.searchParams.get('sessionId') ?? '')
          if (!parsed.success) return sendJson(res, 400, { ok: false, error: { code: 'invalid-input', message: 'sessionId is missing' } })
          const agent = await this.#agents.ensure(parsed.data)
          return sendJson(res, 200, { ok: true, ...agent.snapshot() })
        }
        if (req.method === 'POST' && path === '/send') {
          const parsed = ChatSend.safeParse(await readJson(req))
          if (!parsed.success) return sendJson(res, 400, { ok: false, error: { code: 'invalid-input', message: parsed.error.issues.map((i) => i.message).join('; ') } })
          const agent = await this.#agents.ensure(parsed.data.sessionId)
          agent.followup(createUserMessage({ content: [{ type: 'text', text: parsed.data.text }], source: { kind: 'user' } }))
          return sendJson(res, 200, { ok: true })
        }
        sendJson(res, 404, { ok: false, error: { code: 'not-found', message: 'no such route' } })
      },
    })

    // SSE：白板/对话有动静时推一个递增的 rev
    this.register({
      kind: 'exact', path: '/diagnostic-tutor/events', auth: 'anonymous',
      handler: (req, res) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        res.statusCode = 200
        res.setHeader('content-type', 'text/event-stream; charset=utf-8')
        res.setHeader('cache-control', 'no-cache, no-transform')
        res.setHeader('connection', 'keep-alive')
        res.write(`data: ${JSON.stringify({ hello: true, sessionId: url.searchParams.get('sessionId') ?? '' })}\n\n`)
        this.#sse.add(res)
        const keep = setInterval(() => { try { res.write(': keep-alive\n\n') } catch { /* ignore */ } }, 20_000)
        req.on('close', () => { clearInterval(keep); this.#sse.delete(res) })
      },
    })
  }

  async #handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const pathname = url.pathname
    try {
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        res.statusCode = 200
        res.setHeader('content-type', 'text/html; charset=utf-8')
        res.setHeader('cache-control', 'no-cache')
        res.end(PAGE)
        return
      }
      if (req.method === 'GET' && pathname === '/app.js') {
        const file = fileURLToPath(new URL('../app.js', this.#root))
        const code = await readFile(file, 'utf8').catch(() => undefined)
        if (code === undefined) {
          res.statusCode = 503
          res.setHeader('content-type', 'text/plain; charset=utf-8')
          res.end('还没有构建前端，请先运行 pnpm build')
          return
        }
        res.statusCode = 200
        res.setHeader('content-type', 'text/javascript; charset=utf-8')
        res.setHeader('cache-control', 'no-cache')
        res.end(code)
        return
      }
      if (pathname === '/favicon.ico') { res.statusCode = 204; res.end(); return }

      const route = this.#routes.find((one) => one.kind === 'exact' ? pathname === one.path : (pathname === one.path || pathname.startsWith(`${one.path}/`)))
      if (route) {
        await route.handler(req, res, {})
        return
      }
      if (pathname.startsWith('/diagnostic-tutor/')) {
        sendJson(res, 404, { ok: false, error: { code: 'not-found', message: 'no such route' } })
        return
      }
      res.statusCode = 404
      res.setHeader('content-type', 'text/plain; charset=utf-8')
      res.end('not found')
    } catch (error) {
      this.#ctx.logger.warn(`[grind] request ${req.method} ${pathname} failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: { code: 'internal', message: 'server error' } })
      else res.end()
    }
  }
}

export interface RunningHost {
  readonly url: string
  close(): Promise<void>
  readonly ctx: AppContext
}

export async function startStandalone(options: StandaloneOptions = {}): Promise<RunningHost> {
  const port = options.port ?? Number(process.env.PORT ?? 4310)
  const host = options.host ?? process.env.HOST ?? '127.0.0.1'
  await loadConfig()
  const ctx = new AppContext(options.quiet ? { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} } : {})
  const facility = new DomainFacility((domain, table, key) => ctx.emit('domain/changed', { domain, table, key }))
  const tools = new ToolsHub()
  const prompt = new SystemPromptService(ctx)
  const llm = new LocalLlm()
  const agents = await new AgentRuntime(ctx, prompt, tools).open()
  const web = new StandaloneWeb(ctx, agents, new URL('.', import.meta.url))
  ctx.provide('storageDomain', facility)
  ctx.provide('tools', tools)
  ctx.provide('systemPrompt', prompt)
  ctx.provide('llm', llm)
  ctx.provide('agentDefaultModel', { currentSelection: () => agents.currentDefault() })
  ctx.provide('agents', agents)
  ctx.provide('webServer', web.server)

  // 把会话事件转给 SSE，让白板和对话刷新。
  ctx.on('board/signal', (sessionId: unknown) => { web.broadcast(String(sessionId), 'board') })
  ctx.on('chat/changed', (payload: unknown) => { const id = (payload as { sessionId?: unknown }).sessionId; if (id) web.broadcast(String(id), 'chat') })

  await apply(ctx)
  const url = await web.listen(port, host)
  return {
    url,
    ctx,
    close: async () => {
      await web.close()
      await agents.dispose()
      await ctx.close()
      await facility.closeAll()
    },
  }
}

if (process.argv[1] !== undefined) {
  const main = fileURLToPath(import.meta.url)
  const invoked = process.argv[1].replaceAll('\\', '/')
  if (main.replaceAll('\\', '/') === invoked || main.endsWith('/lib/host/standalone.js')) {
    // 只有确实作为入口节点脚本运行时才自动启动；被测试 import 时不启动。
    if (process.env.GRIND_NO_AUTOSTART !== '1' && main.replaceAll('\\', '/') === invoked) {
      await mainEntry()
    }
  }
}

async function mainEntry(): Promise<void> {
  const running = await startStandalone()
  console.log(`\nGrind 已启动：${running.url}`)
  console.log(`数据目录：${process.env.GRIND_HOME || '~/.grind'}`)
  const stop = async (): Promise<void> => {
    await running.close().catch(() => undefined)
    process.exit(0)
  }
  process.once('SIGINT', () => { void stop() })
  process.once('SIGTERM', () => { void stop() })
}
