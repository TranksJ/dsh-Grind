/** 盯着每个对话的每一轮：是课里的事，还是学习者自己的别的事；一轮结束，切换才对导师生效。 */
import type { Context } from './runtime/context.js'


import { delivery, type Desk } from './lecture/desk.js'
import type { Study } from './study.js'

export { watchStalls } from './stall.js'

/** 课里叫导师的话，和课里的工具：看到它们，就知道这一轮是课的事。 */
const OUR_SOURCES: ReadonlySet<string> = new Set(['whiteboard-lecture', 'diagnostic-tutor'])
const OUR_TOOLS = /^(whiteboard|course|tutor)_/
/** 学习者等的就是这几样：上了板、听完了、出了题、排了课。找图、翻书只是路上的一步。 */
const DELIVERS = /^(whiteboard_(teach|listen)|course_(ask|plan|quiz|topics))$/

export function watchTurns(ctx: Context, study: Pick<Study, 'turnEnded' | 'turnIsOurs'>, desk?: Desk): () => void {
  /** 正在做的那几次，做成了才算交差。结果里只有编号，没有名字。 */
  const calls = new Map<string, Map<string, ReturnType<typeof delivery>>>()
  const ended = (id: string): void => {
    study.turnEnded(id)
    desk?.turnEnded(id)
    calls.delete(id)
  }
  const events = ctx.on('session/event', (session, event) => {
    const id = String(session.id)
    if (event.type === 'turn/end') ended(id)
    else if ((event.type === 'user/message' && OUR_SOURCES.has(event.data.source.kind)) || (event.type === 'tool/call' && OUR_TOOLS.test(event.data.name))) {
      study.turnIsOurs(id)
      desk?.ours(id)
      if (event.type === 'tool/call' && DELIVERS.test(event.data.name)) {
        const here = calls.get(id) ?? new Map<string, ReturnType<typeof delivery>>()
        here.set(String(event.data.callId), delivery(event.data.name, event.data.arguments))
        calls.set(id, here)
      }
    } else if (event.type === 'tool/result') {
      const key = String(event.data.message.toolCallId)
      const call = calls.get(id)?.get(key)
      calls.get(id)?.delete(key)
      if (call && !event.data.message.isError) desk?.done(id, call)
    }
  })
  const disposed = ctx.on('session/disposed', (session) => { ended(String(session.id)) })
  return () => { events(); disposed() }
}
