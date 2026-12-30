/** 入队时绑定题目，领取后在宿主刷新本步提示词之前写入学习者的回答。 */
import type { Context } from './runtime/context.js'


import { MAX_ANSWER_LENGTH } from '../model/schema.js'
import type { DtutorStore } from './store.js'

/** 从 dsh-llm 的 ContentBlock[] 中抽取纯文本。 */
export function extractLearnerText(content: unknown): string {
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const block of content) {
    if (
      block !== null &&
      typeof block === 'object' &&
      (block as { type?: unknown }).type === 'text' &&
      typeof (block as { text?: unknown }).text === 'string'
    ) {
      const piece = (block as { text: string }).text.trim()
      if (piece.length > 0) parts.push(piece)
    }
  }
  return parts.join('\n').trim()
}

/** `isActive`：会话在复习考试模式。教学模式里说的话不是在答题，不能记成回答。 */
export function attachAnswerCapture(
  ctx: Context, store: DtutorStore, isActive: (sessionId: string) => boolean = () => true,
): () => void {
  const inbox = new Map<string, Map<string, string | null>>()
  const awaitingTurnEnd = new Set<string>()

  const events = ctx.on('session/event', (session: any, event: any) => {
    const id = String(session.id)
    switch (event.type) {
      case 'agent/inbox/spliced': {
        const users = event.data.inserted.filter((message: any) => message.source.kind === 'user')
        if (!users.length) break
        const view = isActive(id) ? store.goalViewForSession(id) : undefined
        const pendingId = view?.phase === 'diagnosing' ? view.pendingProbe?.id ?? null : null
        const entries = inbox.get(id) ?? new Map<string, string | null>()
        // An edit or queue-to-steer move can reinsert the same message ID.
        for (const message of users) {
          if (!entries.has(message.id)) entries.set(message.id, pendingId)
        }
        inbox.set(id, entries)
        break
      }
      case 'user/message':
        if (event.data.source.kind === 'user' && isActive(id) && store.goalViewForSession(id)?.phase === 'diagnosing') {
          awaitingTurnEnd.add(id)
        }
        break
      case 'tool/call':
        if (event.data.name.startsWith('tutor_')) {
          store.resetTutorSilent(id)
          awaitingTurnEnd.delete(id)
        }
        break
      case 'turn/end':
        if (awaitingTurnEnd.delete(id) && ['completed', 'max-tokens'].includes(event.data.reason.kind)) {
          store.finishSilentTurn(id)
        }
        break
    }
  })

  const discarded = ctx.on('agent/inbox/discarded', ({ agent, message }) => {
    // rc.5 removes and reinserts a steered message synchronously with its original ID.
    const entries = inbox.get(String(agent.id))
    if (!entries) return
    queueMicrotask(() => {
      const stillQueued = [...(agent.inbox?.nextTurn ?? []), ...(agent.inbox?.nextStep ?? [])].some(m => m.id === message.id)
      if (!stillQueued) entries.delete(message.id)
    })
  })

  const capture = ctx.on('agent/pre-step', async (payload, next) => {
    const id = String(payload.agent.id)
    const entries = inbox.get(id)
    try {
      const decision = await next()
      if (decision.kind !== 'enter' || !entries) return decision
      for (const message of decision.messages) {
        const probeId = entries.get(message.id)
        if (message.source.kind !== 'user' || !probeId) continue
        const text = extractLearnerText(message.content)
        if (text) {
          await store.recordAnswerForSession(id, probeId, {
            text: text.slice(0, MAX_ANSWER_LENGTH),
            ...(text.length > MAX_ANSWER_LENGTH ? { truncated: true } : {}),
            via: 'chat', messageId: message.id, at: new Date().toISOString(),
          })
        }
      }
      return decision
    } finally {
      for (const message of payload.messages) entries?.delete(message.id)
    }
  })

  const closed = ctx.on('session/disposed', session => {
    const id = String(session.id)
    inbox.delete(id)
    awaitingTurnEnd.delete(id)
    store.resetTutorSilent(id)
  })
  return () => { events(); discarded(); capture(); closed() }
}
