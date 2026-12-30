/**
 * 注册导师系统提示词（按会话门控）与动态状态上下文，以及唤醒导师的 `followup`。
 *
 * - `systemPrompt.section` 只在 `session_links` 有记录、并且处在复习考试模式的会话里返回协议全文，
 *   其他会话返回空字符串（宿主会丢弃空段落，绝不污染普通对话）。
 * - `systemPrompt.context` 每一步动态刷新，放入 `derive.ts` 算出的精简状态摘要。
 * - 两处都设 `interpolate: false`，防止学习者原话里的 `{{...}}` 触发模板报错。
 * - `followup` 使用插件自有 `source.kind = 'diagnostic-tutor'`，不会被 `capture.ts` 误捕获。
 */
import type { Context } from '../runtime/context.js'
import { createUserMessage } from '../runtime/llm.js'
import type { SystemPrompt } from '../runtime/prompt.js'


import { formatContextSummary } from '../../model/derive.js'
import type { PromptResult } from '../http.js'
import type { DtutorStore } from '../store.js'
import { TUTOR_PROTOCOL } from './protocol.js'

export const PLUGIN_SOURCE = 'diagnostic-tutor'
export const TUTOR_SECTION_NAME = 'diagnostic-tutor:protocol'
export const TUTOR_CONTEXT_NAME = 'diagnostic-tutor:state'

export type SystemPromptLike = Pick<SystemPrompt, 'section' | 'context'>

/** 在宿主 SystemPrompt 服务上挂接按会话门控的教学协议与逐步状态摘要。 */
export function registerTutorPrompt(
  systemPrompt: SystemPromptLike, store: DtutorStore, isActive: (sessionId: string) => boolean = () => true,
): () => void {
  const disposeSection = systemPrompt.section({
    name: TUTOR_SECTION_NAME,
    order: 650,
    interpolate: false,
    text: (assemblyCtx) => {
      const sessionId = assemblyCtx.agent?.id === undefined ? undefined : String(assemblyCtx.agent.id)
      if (sessionId === undefined || !isActive(sessionId) || store.getGoalForSession(sessionId) === undefined) return ''
      return TUTOR_PROTOCOL
    },
  })

  const disposeContext = systemPrompt.context({
    name: TUTOR_CONTEXT_NAME,
    order: 250,
    interpolate: false,
    text: (assemblyCtx) => {
      const sessionId = assemblyCtx.agent?.id === undefined ? undefined : String(assemblyCtx.agent.id)
      if (sessionId === undefined || !isActive(sessionId)) return ''
      const view = store.goalViewForSession(sessionId)
      if (view === undefined) return ''
      const silentCount = store.getTutorSilentCount(sessionId)
      return silentCount > 0
        ? formatContextSummary(view, { silentTurnCount: silentCount })
        : formatContextSummary(view)
    },
  })

  return () => {
    disposeContext()
    disposeSection()
  }
}

/** 这个会话的导师是不是正在跑。没有 agent 注册表，或会话没有活着的 agent，都算没在跑。 */
export function isTutorRunning(ctx: Context, sessionId: string): boolean {
  return ctx.get('agents')?.get(sessionId as never)?.status === 'running'
}

/** 用插件自有 source 唤醒目标会话的 agent（不会唤醒其他无关会话）。 */
export function promptSession(ctx: Context, sessionId: string | undefined, text: string): PromptResult {
  if (sessionId === undefined || sessionId.length === 0) {
    return { prompted: false, reason: 'no sessionId supplied' }
  }
  const agents = ctx.get('agents')
  if (!agents) {
    return { prompted: false, reason: 'this profile has no agent registry' }
  }
  const agent = agents.get(sessionId as never)
  if (!agent) {
    return { prompted: false, reason: 'that session has no live agent yet — send a message in chat and retry' }
  }
  agent.followup(
    createUserMessage({
      content: [{ type: 'text', text }],
      source: { kind: PLUGIN_SOURCE },
    }),
  )
  return { prompted: true }
}
