/**
 * 模型写到一半没动静了，早点重来。
 *
 * 有时候和 DeepSeek 的连接已经断了，却谁也没说。宿主要等满 5 分钟才算断，学习者就在白板前干等 6～8 分钟。
 * 这里只管正在上的课：等了一分钟一个字都没来，就照宿主自己的说法报「超时」，它会马上重连，再要一遍。
 *
 * - 开头等久一点：DeepSeek 忙的时候要排队，重连反而排到后面去。
 * - 连着断两次就不再催，还按宿主原来的等，免得把它那几次重试的机会都用完。
 * - 别家的模型不管：有的想的时候什么都不往外发，等几分钟是正常的。
 */
import type { Context } from './runtime/context.js'
interface StreamChunk { readonly type: string; readonly reason?: { readonly kind: string; readonly failure?: { readonly message: string; readonly code: string }; readonly [key: string]: unknown }; readonly [key: string]: unknown }
interface GenerateOptions { readonly sessionId?: unknown; readonly purpose?: unknown; readonly provider: string }

/** 一个字还没来时，最多等多久；写起来以后，中间最多停多久。 */
export const FIRST_MS = 120_000
export const BETWEEN_MS = 60_000
const CUTS = 2

/** 到时间还没来，给 undefined。 */
async function within<T>(coming: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try { return await Promise.race([coming, new Promise<undefined>((done) => { timer = setTimeout(() => { done(undefined) }, ms) })]) } finally { clearTimeout(timer) }
}

export async function* hurried(source: AsyncIterable<StreamChunk>, onCut: () => void): AsyncIterable<StreamChunk> {
  const chunks = source[Symbol.asyncIterator]()
  let over = false
  let wait = FIRST_MS
  try {
    for (;;) {
      const coming = chunks.next()
      const got = await within(coming, wait)
      if (got === undefined) {
        over = true
        // 原来那条连接要等宿主自己收，不等它；它后来说什么都不听了
        coming.catch(() => undefined)
        chunks.return?.().catch(() => undefined)
        onCut()
        yield { type: 'finish', reason: { kind: 'error', failure: { message: `no reply from the model for ${wait / 1000}s`, code: 'TIMEOUT' } } }
        return
      }
      if (got.done) { over = true; return }
      if (/-delta$/.test(got.value.type)) wait = BETWEEN_MS
      yield got.value
    }
  } finally {
    if (!over) await chunks.return?.()
  }
}

/** `ours`：这个对话正上着课。 */
export function watchStalls(ctx: Context, ours: (sessionId: string) => boolean): () => void {
  /** 每个对话连着断了几次。 */
  const cuts = new Map<string, number>()
  const watched = (options: GenerateOptions): string | undefined => {
    const id = options.sessionId === undefined ? '' : String(options.sessionId)
    return id && options.purpose === undefined && options.provider.startsWith('deepseek') && ours(id) ? id : undefined
  }
  async function* counted(id: string, source: AsyncIterable<StreamChunk>): AsyncIterable<StreamChunk> {
    let cut = false
    for await (const chunk of (cuts.get(id) ?? 0) < CUTS ? hurried(source, () => { cut = true }) : source) {
      if (cut) cuts.set(id, (cuts.get(id) ?? 0) + 1)
      else if (chunk.type === 'finish' && chunk.reason?.kind !== 'error') cuts.delete(id)
      yield chunk
    }
  }
  return ctx.on('llm/stream', (options, next) => {
    const id = watched(options)
    return id === undefined ? next() : counted(id, next())
  })
}
