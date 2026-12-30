/**
 * 用 DeepSeek 的语音合成念一句话（https://api-docs.deepseek.com/zh-cn/guides/tts）。
 * 独立版直接用本机设置里填的 DeepSeek API Key；默认仍用电脑自带的声音，选云端声音才按字数计费。
 */
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '../runtime/context.js'
import { apiKey, deepseekBase } from '../runtime/config.js'
import { z } from 'zod'

import { CLOUD_VOICES } from '../../model/lecture/timing.js'
import type { WebServerLike } from '../http.js'
import { guarded } from '../trust-fence.js'

export const VOICE_PREFIX = '/diagnostic-tutor/voice'
const TIMEOUT_MS = 30_000
const KEEP_BYTES = 300 * 1024 * 1024
const AGAIN_MS = 500
const LOG = 'trouble.log'
const LOG_LINES = 200
const Speak = z.object({ text: z.string().trim().min(1).max(1000), voice: z.enum(CLOUD_VOICES) })

export type SpeechProblem = 'no-account' | 'no-balance' | 'busy' | 'offline' | 'failed'
const PROBLEMS: Record<number, SpeechProblem> = { 401: 'no-account', 402: 'no-balance', 429: 'busy', 503: 'busy', 504: 'busy' }
export class SpeechError extends Error {
  constructor(readonly code: SpeechProblem) { super(code) }
}

export interface Keys { ready(): Promise<boolean>; key(): Promise<string | undefined> }
function configKeys(): Keys {
  return {
    ready: async () => (await apiKey()) !== undefined,
    key: apiKey,
  }
}
export function apiKeyForSpeech(_ctx: Context): Keys { return configKeys() }
export function hostKeys(_ctx: Context): Keys { return configKeys() }

/** 一边合成一边返回的 WAV，文件头里的长度是占位的。按实际收到的写回去，播放器才知道有多长。 */
export function fixLength(wav: Buffer): Buffer {
  const data = wav.indexOf('data', 12, 'latin1')
  if (wav.toString('latin1', 0, 4) !== 'RIFF' || data < 0 || data + 8 >= wav.length) throw new SpeechError('failed')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.writeUInt32LE(wav.length - data - 8, data + 4)
  return wav
}

function reasonOf(error: unknown): string {
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout'
  const code = (error as { cause?: { code?: unknown } } | undefined)?.cause?.code
  return typeof code === 'string' && /^[A-Z0-9_]{2,40}$/.test(code) ? code : 'network'
}

export class Speech {
  readonly #pending = new Map<string, Promise<Buffer>>()

  constructor(readonly keys: Keys, private readonly send: typeof fetch = fetch, private readonly dir = join(tmpdir(), 'grind-voice'), private readonly againMs = AGAIN_MS) {}

  speak(text: string, voice: string): Promise<Buffer> {
    const name = createHash('sha256').update(`${voice}\n${text}`).digest('hex').slice(0, 40)
    const running = this.#pending.get(name)
    if (running) return running
    const work = this.#load(join(this.dir, `${name}.wav`), text, voice).finally(() => this.#pending.delete(name))
    this.#pending.set(name, work)
    return work
  }

  async #load(file: string, text: string, voice: string): Promise<Buffer> {
    const kept = await readFile(file).catch(() => undefined)
    if (kept) return kept
    const wav = await this.#synthesize(text, voice)
    await this.#keep(file, wav).catch(() => undefined)
    return wav
  }

  async #synthesize(text: string, voice: string): Promise<Buffer> {
    const key = await this.keys.key()
    if (!key) throw new SpeechError('no-account')
    for (let tries = 1; ; tries += 1) {
      const from = Date.now()
      let status: number | undefined
      let why = 'not-audio'
      try {
        const reply = await this.send(`${deepseekBase()}/v1/tools/tts`, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({ text, voice_id: voice, format: 'wav' }),
        })
        status = reply.status
        if (reply.ok) return fixLength(Buffer.from(await reply.arrayBuffer()))
        why = `http-${status}`
      } catch (error) {
        if (!(error instanceof SpeechError)) why = reasonOf(error)
      }
      await this.#note({ at: new Date().toISOString(), why, ms: Date.now() - from, chars: text.length, tries }).catch(() => undefined)
      const again = tries === 1 && (status === undefined ? why !== 'timeout' : [500, 502, 503].includes(status))
      if (!again) throw new SpeechError(status === undefined ? (why === 'timeout' ? 'busy' : 'offline') : PROBLEMS[status] ?? 'failed')
      await new Promise((resolve) => setTimeout(resolve, this.againMs))
    }
  }

  async #note(line: Record<string, string | number>): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    const file = join(this.dir, LOG)
    const before = (await readFile(file, 'utf8').catch(() => '')).split('\n').filter(Boolean)
    await writeFile(file, `${[...before, JSON.stringify(line)].slice(-LOG_LINES).join('\n')}\n`, { mode: 0o600 })
  }

  async #keep(file: string, wav: Buffer): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    await writeFile(`${file}.part`, wav, { mode: 0o600 })
    await rename(`${file}.part`, file)
    const files = await Promise.all((await readdir(this.dir)).filter((name) => /^[0-9a-f]{40}\.wav$/.test(name)).map(async (name) => { const path = join(this.dir, name); const { size, mtimeMs } = await stat(path); return { path, size, mtimeMs } }))
    let total = files.reduce((sum, { size }) => sum + size, 0)
    for (const { path, size } of files.sort((a, b) => a.mtimeMs - b.mtimeMs)) {
      if (total <= KEEP_BYTES) break
      await rm(path, { force: true })
      total -= size
    }
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let text = ''
  for await (const chunk of req as AsyncIterable<Buffer>) { text += chunk.toString('utf8'); if (text.length > 8192) return undefined }
  try { return JSON.parse(text) as unknown } catch { return undefined }
}

export function createVoiceHandler(speech: Speech): ReturnType<typeof guarded> {
  const json = (res: ServerResponse, status: number, body: unknown): void => { res.statusCode = status; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(body)) }
  return guarded(async (req, res) => {
    const route = `${req.method ?? 'GET'} ${new URL(req.url ?? '/', 'http://127.0.0.1').pathname.replace(VOICE_PREFIX, '')}`
    if (route === 'GET /state') return json(res, 200, { ok: true, ready: await speech.keys.ready().catch(() => false) })
    if (route !== 'POST /speak') return json(res, 404, { ok: false, error: { code: 'not-found' } })
    const parsed = Speak.safeParse(await readJson(req))
    if (!parsed.success) return json(res, 400, { ok: false, error: { code: 'invalid-input' } })
    try {
      const wav = await speech.speak(parsed.data.text, parsed.data.voice)
      res.statusCode = 200
      res.setHeader('content-type', 'audio/wav')
      res.setHeader('cache-control', 'no-store')
      res.end(wav)
    } catch (error) {
      json(res, 502, { ok: false, error: { code: error instanceof SpeechError ? error.code : 'failed' } })
    }
  })
}

export const registerVoiceHttp = (ctx: Context, server: WebServerLike): (() => void) =>
  server.register({ kind: 'prefix', path: VOICE_PREFIX, auth: 'required', handler: createVoiceHandler(new Speech(apiKeyForSpeech(ctx))) })
