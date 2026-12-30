/**
 * 导师听学习者讲的工具 `whiteboard_listen`：一句句标出哪里讲对了、哪里不对、漏了什么。
 *
 * - 学习者讲完、导师还没听完的那一会儿才有，平时看不到。
 * - 学习者说的话由程序保管，导师只能指着说，改不了；抄错了字、指了板上没有的东西就退回。连着两次不对，第三次丢掉对不上的，其余照收。
 */
import type { AgentLike as Agent } from '../runtime/tools.js'
import { parameterSchemaSpecToJsonSchema } from '../runtime/tools.js'
import type { ParameterSchemaSpec, ToolDefinition, ToolRunContext } from '../runtime/tools.js'

import { heardBack, ListenArgsSchema } from '../../model/lecture/listen.js'
import { countHeard, openRetell } from '../../model/lecture/retell.js'
import type { LectureStore } from './store.js'
import { toSpec, unwrap } from './tool-spec.js'

export const LISTEN_TOOL = 'whiteboard_listen'
const STRICT_TRIES = 2
const DESCRIPTION = 'The learner has just explained the lesson back in their own words. Mark every line they said, as someone who never learned it would hear it. Follow "When the learner teaches you" in the Whiteboard Lecture Protocol.'

/** 有的模型会把里面的一层写成 JSON 字符串。 */
const tidy = (raw: unknown): unknown => {
  if (typeof raw !== 'object' || raw === null) return raw
  const inner = (value: unknown): unknown => {
    const plain = unwrap(value)
    if (Array.isArray(plain)) return plain.map(inner)
    return typeof plain === 'object' && plain !== null ? Object.fromEntries(Object.entries(plain).filter(([, one]) => one !== null && one !== '').map(([key, one]) => [key, key === 'show' ? unwrap(one) : one])) : plain
  }
  return Object.fromEntries(Object.entries(raw).filter(([, one]) => one !== null && one !== '').map(([key, one]) => [key, key === 'marks' || key === 'missed' || key === 'hard' ? inner(one) : one]))
}

export function createListenTool(store: LectureStore, isLinked: (agent: Agent | undefined) => boolean, boardOf: (sessionId: string) => string | undefined, next: (sessionId: string) => string): ToolDefinition {
  const failures = new Map<string, { toldAt: string; tries: number }>()
  return {
    name: LISTEN_TOOL,
    description: DESCRIPTION,
    parameters: { ...parameterSchemaSpecToJsonSchema((toSpec(ListenArgsSchema) as { properties: ParameterSchemaSpec }).properties) },
    output: { schema: { type: 'object', additionalProperties: true }, render: (_args: unknown, value: unknown) => [{ type: 'text', text: JSON.stringify(value) }] },
    presentCall: (args) => ({ card: 'generic', title: 'Listen to the learner', kind: 'other', rawInput: args }),
    execute: async (raw: unknown, { agent }: ToolRunContext) => {
      const sessionId = String(agent?.id ?? '')
      const board = isLinked(agent) ? boardOf(sessionId) : undefined
      const view = board === undefined ? undefined : store.view(board)
      const retell = view && openRetell(view.lecture)
      if (board === undefined || !view || !retell) throw new Error('the learner is not explaining anything right now; do not call whiteboard_listen')
      const failed = failures.get(board)
      const tries = failed?.toldAt === retell.toldAt ? failed.tries : 0
      try {
        const parsed = ListenArgsSchema.safeParse(tidy(raw))
        const reject = (problems: readonly string[]): Error => new Error(`rejected, nothing was shown to the learner. Fix and send all marks again:\n${problems.slice(0, 8).map((problem) => `- ${problem}`).join('\n')}`)
        if (!parsed.success) throw reject(parsed.error.issues.map(({ path, message }) => `${path.join('.') || 'arguments'}: ${message}`))
        const { back, problems } = heardBack(parsed.data, view, retell)
        const facts = countHeard({ ...retell, back })
        for (const line of facts.unreviewed ?? []) {
          if (back.marks.some(mark => mark.line === line)) problems.push(`line ${line}: part of this line has no mark. Check the whole claim, including the numbers. Omit quote to mark the whole line or mark each part separately.`)
        }
        if (problems.length > 0 && (tries < STRICT_TRIES || back.marks.length === 0)) throw reject(problems)
        await store.heed(board, retell.no, back)
        failures.delete(board)
        return { ok: true, round: retell.no, ...facts, next: next(sessionId) }
      } catch (error) {
        failures.set(board, { toldAt: retell.toldAt, tries: tries + 1 })
        throw error
      }
    },
  } as ToolDefinition
}
