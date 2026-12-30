/** 独立版的学习宿主：不再依赖 DSH 的工作区和会话服务，只用本地 HTTP 接口。 */
import { post } from '../request.js'
import { NoWorkspaceError, getStudy } from '../study/state.js'
import type { StudyHost } from '../study/state.js'

export interface StandaloneStudyHost extends StudyHost {
  current(): string | undefined
  subscribe(listener: () => void): () => void
}

export function createStandaloneStudyHost(): StandaloneStudyHost {
  let current: string | undefined
  const listeners = new Set<() => void>()
  const tell = (): void => { for (const listener of [...listeners]) listener() }

  const host: StandaloneStudyHost = {
    current: () => current,
    subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    currentSession: () => current,
    isBlank: (sessionId) => getStudy().topics[sessionId] === undefined,
    canOpen: () => true,
    openSession: (sessionId) => {
      if (current === sessionId) return
      current = sessionId
      tell()
    },
    ready: () => Promise.resolve(),
    newSession: async () => {
      try {
        const reply = await post<{ sessionId?: string }>('/room', { workspaceId: 'local' }, 'study')
        if (reply.sessionId) return reply.sessionId
      } catch (error) {
        if (error instanceof Error && error.message.includes('model')) throw error
      }
      throw new NoWorkspaceError('could not create a conversation')
    },
    showPanel: () => {},
  }
  return host
}
