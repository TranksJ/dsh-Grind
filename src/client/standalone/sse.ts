/** 独立版 SSE：服务端有动静（工具调用、流式回答）时推一个递增的 rev，界面据此重新读。 */
import { useSyncExternalStore } from 'react'

const revs = new Map<string, number>()
const listeners = new Set<() => void>()
let source: EventSource | undefined
let started = false

function tell(): void {
  for (const listener of [...listeners]) listener()
}

export function startEventStream(): void {
  if (started || typeof EventSource === 'undefined') return
  started = true
  try {
    source = new EventSource('/diagnostic-tutor/events')
    source.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as { sessionId?: unknown; rev?: unknown; hello?: unknown }
        if (data.hello === true) return
        const id = typeof data.sessionId === 'string' ? data.sessionId : ''
        if (id.length === 0) return
        revs.set(id, typeof data.rev === 'number' ? data.rev : (revs.get(id) ?? 0) + 1)
        tell()
      } catch { /* 不是 JSON 的心跳 */ }
    }
    source.onerror = () => { /* EventSource 自己会重连 */ }
  } catch { started = false }
}

export function subscribeSessionEvents(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useSessionRev(sessionId: string | undefined): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    () => (sessionId === undefined ? 0 : revs.get(sessionId) ?? 0),
    () => 0,
  )
}
