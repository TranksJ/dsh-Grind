/**
 * 6 个导师工具（全部 `tutor_` 前缀）：
 *   `tutor_state`、`tutor_intake`、`tutor_map`、`tutor_ask`、`tutor_judge`、`tutor_blueprint`。
 *
 * - 参数全部由 zod 定义，通过 `toolSpec()` 投影到宿主 DSL，执行前再次用 zod 校验。
 * - 不是已绑定学习目标的会话调用一律拒绝。
 * - 不提供任何「确认」或直接写掌握状态的工具。
 */
import type { Context } from '../runtime/context.js'
import type { AgentLike as Agent } from '../runtime/tools.js'
import type { AgentLike as ScopeKey } from '../runtime/tools.js'
import { defineTool, parameterSchemaSpecToJsonSchema } from '../runtime/tools.js'
import type {
  ParameterSchemaSpec,
  ToolDefinition,
  ToolRegistry,
  ToolRunContext,
  ValueSchemaSpec,
} from '../runtime/tools.js'
import { z } from 'zod'

import {
  CONCEPT_ID,
  JUDGE_VERDICTS,
  MAX_PROBE_CONCEPTS,
  MAX_QUESTION_LENGTH,
  PROBE_KINDS,
  SAFE_KEY,
} from '../../model/schema.js'
import type { IntakeField, SessionLink } from '../../model/schema.js'
import { normalizeModelText } from '../../model/text.js'
import { isConceptCovered, nextHint } from '../../model/derive.js'
import type { GoalView } from '../../model/derive.js'
import type { DtutorStore, MapOp } from '../store.js'
import { ToolFailureGuard } from './guard.js'
import { REPLAN_PREREQUISITE_HINT } from './protocol.js'
import { BLUEPRINT_DESCRIPTION, BlueprintArgsSchema, presentBlueprint, runBlueprint } from './blueprint-tool.js'

type JsonVal = string | number | boolean | null | JsonVal[] | { [key: string]: JsonVal }
type JsonRecord = Record<string, JsonVal>

const toJson = (value: unknown): JsonRecord => JSON.parse(JSON.stringify(value)) as JsonRecord

/** 把 zod schema 投影成 dsh-tools 的 ValueSchemaSpec；语义约束仍由 zod 校验。 */
export function toolSpec(schema: z.ZodType): ValueSchemaSpec {
  const project = (value: Record<string, unknown>): ValueSchemaSpec => {
    const union = (value.anyOf ?? value.oneOf) as Record<string, unknown>[] | undefined
    if (union) {
      return { oneOf: union.map(project) as [ValueSchemaSpec, ValueSchemaSpec, ...ValueSchemaSpec[]] }
    }
    if (value.type === 'object') {
      const required = (value.required ?? []) as string[]
      const properties: ParameterSchemaSpec = {}
      for (const [key, child] of Object.entries((value.properties ?? {}) as Record<string, Record<string, unknown>>)) {
        properties[key] = { ...project(child), ...(required.includes(key) ? { required: true as const } : {}) }
      }
      return { type: 'object', additionalProperties: false, properties }
    }
    if (value.type === 'array') {
      return { type: 'array', items: project(value.items as Record<string, unknown>) }
    }
    let scalarType = value.type as string | undefined
    if (scalarType === undefined && value.const !== undefined) {
      scalarType = value.const === null ? 'null' : typeof value.const
    }
    if (scalarType === undefined && Array.isArray(value.enum) && value.enum.length > 0) {
      scalarType = value.enum[0] === null ? 'null' : typeof value.enum[0]
    }
    if (scalarType === undefined || !['string', 'number', 'integer', 'boolean', 'null'].includes(scalarType)) {
      throw new Error(`Unsupported tutor tool schema type: ${String(scalarType)}`)
    }
    return {
      type: scalarType,
      ...(value.enum !== undefined ? { enum: value.enum } : {}),
      ...(value.const !== undefined ? { const: value.const } : {}),
    } as ValueSchemaSpec
  }
  return project(z.toJSONSchema(schema) as Record<string, unknown>)
}

function parameterSpec(schema: z.ZodObject<z.ZodRawShape>): ParameterSchemaSpec {
  const projected = toolSpec(schema)
  if (!('type' in projected) || projected.type !== 'object') {
    throw new Error('Tool parameter root must project to an object schema')
  }
  return projected.properties ?? {}
}

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`).join('; ')
    throw new Error(`invalid arguments: ${issues}`)
  }
  return parsed.data
}

const toolOutput = {
  schema: { type: 'object', additionalProperties: true } as const,
  render: (_args: unknown, value: unknown) => [{ type: 'text' as const, text: JSON.stringify(value) }],
}

function compactView(view: GoalView): Record<string, unknown> {
  return {
    goalId: view.goal.id,
    goalText: view.goal.text,
    locale: view.goal.locale,
    phase: view.phase,
    missingIntake: view.missingIntake,
    mapRev: view.mapRev,
    concepts: view.concepts.map((c) => ({
      id: c.id,
      label: c.label,
      ...(c.archived ? { archived: true } : {}),
      status: c.status,
      probeCount: c.probeCount,
      ...(c.blockedBy !== undefined && c.blockedBy.length > 0 ? { blockedBy: c.blockedBy } : {}),
    })),
    edges: view.edges,
    probeCount: view.probeCount,
    maxProbes: view.maxProbes,
    pendingProbe: view.pendingProbe === null ? null : { id: view.pendingProbe.id, seq: view.pendingProbe.seq, question: view.pendingProbe.question },
    unjudgedProbe:
      view.unjudgedProbe === null
        ? null
        : {
            id: view.unjudgedProbe.id,
            seq: view.unjudgedProbe.seq,
            question: view.unjudgedProbe.question,
            answer: view.unjudgedProbe.answer,
          },
    diagnosisComplete: view.diagnosisComplete,
    ...(view.diagnosisCompleteReason === undefined ? {} : { diagnosisCompleteReason: view.diagnosisCompleteReason }),
    nextFocus: view.nextFocus,
    ...(view.blueprint ? { blueprint: view.blueprint.latest } : {}),
    next: nextHint(view),
  }
}

/* --------------------------------------------------------- Zod 输入定义 */

const StateArgsSchema = z.object({})

const IntakeArgsSchema = z.object({
  goal: z.string().min(1).max(500).optional(),
  background: z.string().min(1).max(500).optional(),
  purpose: z.string().min(1).max(500).optional(),
  targetLevel: z.string().min(1).max(500).optional(),
  timeBudget: z.string().min(1).max(500).optional(),
})

const MapOpSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add'), id: z.string().regex(CONCEPT_ID), label: z.string().min(1).max(80), summary: z.string().max(300).optional() }),
  z.object({ op: z.literal('rename'), id: z.string().regex(CONCEPT_ID), label: z.string().min(1).max(80), summary: z.string().max(300).optional() }),
  z.object({ op: z.literal('link'), from: z.string().regex(CONCEPT_ID), to: z.string().regex(CONCEPT_ID) }),
  z.object({ op: z.literal('unlink'), from: z.string().regex(CONCEPT_ID), to: z.string().regex(CONCEPT_ID) }),
  z.object({ op: z.literal('archive'), id: z.string().regex(CONCEPT_ID) }),
])

const MapArgsSchema = z.object({
  expectedRev: z.number().int().nonnegative(),
  ops: z.array(MapOpSchema).min(1).max(30),
})

const AskArgsSchema = z.object({
  conceptIds: z.array(z.string().regex(CONCEPT_ID)).min(1)
    .max(MAX_PROBE_CONCEPTS, `List at most ${MAX_PROBE_CONCEPTS} concepts directly tested by this question.`),
  kind: z.enum(PROBE_KINDS),
  question: z.string().min(1).max(MAX_QUESTION_LENGTH),
  options: z.array(z.string().min(1).max(120)).min(2).max(5).optional(),
  intent: z.string().min(1).max(300),
})

const JudgeArgsSchema = z.object({
  probeId: z.string().regex(SAFE_KEY),
  verdict: z.enum(JUDGE_VERDICTS),
  reason: z.string().min(1).max(300),
  misconception: z.string().max(300).optional(),
})

/**
 * 六个工具一起开放。与宿主 AgentToolRegistry 一样，按 Agent 对象独立授权，
 * 无作用域的目录列出全部定义，执行时仍须检查实际调用的 Agent。
 */
export function createTutorRegistry(
  ctx: Context, store: DtutorStore, isActive: (sessionId: string) => boolean = () => true,
): Pick<ToolRegistry, 'get' | 'getAll'> {
  const links = new WeakMap<ScopeKey, SessionLink>()
  const refresh = (agent: Agent): undefined => {
    const link = store.getSessionLink(agent.id)
    if (link) links.set(agent, link)
    else links.delete(agent)
  }
  const refreshSession = (id: string) => {
    const agent = ctx.get('agents')?.get(id as Agent['id'])
    if (agent) refresh(agent)
  }

  ctx.on('agent/created', ({ agent }) => refresh(agent))
  ctx.on('agent/disposed', ({ agent }) => { links.delete(agent) })
  ctx.on('session/event', (session, event: { type: string }) => {
    if (event.type === 'agent-preset/selected') refreshSession(session.id)
  })
  // domain/changed 在持久化成功、内存更新后同步发出，早于 /start 的 followup。
  ctx.on('domain/changed', ({ domain, table, key }) => {
    if (domain === store.name && table === 'session_links') refreshSession(key)
  })
  for (const agent of ctx.get('agents')?.list() ?? []) refresh(agent)

  const guard = new ToolFailureGuard()
  ctx.on('session/disposed', session => guard.clearSession(session.id))
  // 同一个会话也可能切到教学模式，那时这组工具要收起来
  const linkOf = (scope: ScopeKey): SessionLink | undefined => {
    const link = links.get(scope)
    return link && isActive(link.sessionId) ? link : undefined
  }
  const definitions = createTutorTools(store, linkOf, guard)
  const getAll = (scope?: ScopeKey) => scope === undefined || linkOf(scope) ? definitions : []
  return {
    getAll,
    get: (name, scope) => getAll(scope).find(tool => tool.name === name),
  }
}

function createTutorTools(store: DtutorStore, linkOf: (scope: ScopeKey) => SessionLink | undefined, guard: ToolFailureGuard): ToolDefinition[] {
  const requireLink = ({ agent }: ToolRunContext): SessionLink => {
    if (!agent?.id) throw new Error('tutor tools require an active conversation session')
    const link = linkOf(agent)
    if (!link) {
      throw new Error('not-a-learning-session: this conversation has no linked learning goal; do not call tutor_* tools here')
    }
    return link
  }

  const runGuarded = async <T>(toolName: string, exec: ToolRunContext, task: (link: SessionLink) => Promise<T>): Promise<T> => {
    const link = requireLink(exec)
    return guard.run(toolName, link.sessionId, () => task(link))
  }

  return [
    defineTool({
      name: 'tutor_state',
      description: 'Read the compact GoalView for this linked learning session (phase, concept statuses, edges, pending/unjudged probe, nextFocus, latest blueprint).',
      parameters: parameterSpec(StateArgsSchema),
      output: toolOutput,
      execute: (raw, exec) =>
        runGuarded('tutor_state', exec, async ({ sessionId, goalId }) => {
          parseOrThrow(StateArgsSchema, raw)
          const view = store.goalViewForSession(sessionId)
          if (!view) throw new Error(`goal "${goalId}" not found`)
          return toJson(compactView(view))
        }),
    }),

    defineTool({
      name: 'tutor_intake',
      description: 'Record the learner self-reported goal, background, purpose, targetLevel, or timeBudget. Stored as self-report only; never counts as mastery.',
      parameters: parameterSpec(IntakeArgsSchema),
      output: toolOutput,
      execute: (raw, exec) =>
        runGuarded('tutor_intake', exec, async ({ goalId }) => {
          const input = parseOrThrow(IntakeArgsSchema, raw)
          const patch: Partial<Record<IntakeField, string>> = {}
          if (input.goal !== undefined) patch.goal = input.goal
          if (input.background !== undefined) patch.background = input.background
          if (input.purpose !== undefined) patch.purpose = input.purpose
          if (input.targetLevel !== undefined) patch.targetLevel = input.targetLevel
          if (input.timeBudget !== undefined) patch.timeBudget = input.timeBudget
          const { view, recorded } = await store.updateIntake(goalId, patch, 'tutor')
          return toJson({
            ok: true,
            goalId,
            recorded,
            missing: view.missingIntake,
            phase: view.phase,
            next: nextHint(view),
          })
        }),
    }),

    defineTool({
      name: 'tutor_map',
      description: 'Update the prerequisite concept map with expectedRev. Supports add, rename, link (from is prerequisite of to), unlink, and archive. Rejects cycles, dangling edges and archiving concepts referenced by the latest blueprint.',
      parameters: parameterSpec(MapArgsSchema),
      output: toolOutput,
      execute: (raw, exec) =>
        runGuarded('tutor_map', exec, async ({ goalId }) => {
          const input = parseOrThrow(MapArgsSchema, raw)
          const ops: MapOp[] = input.ops.map((item): MapOp => {
            if (item.op === 'add') {
              return {
                op: 'add',
                id: item.id,
                label: item.label,
                ...(item.summary === undefined ? {} : { summary: item.summary }),
              }
            }
            if (item.op === 'rename') {
              return {
                op: 'rename',
                id: item.id,
                label: item.label,
                ...(item.summary === undefined ? {} : { summary: item.summary }),
              }
            }
            return item
          })
          const { map, view } = await store.applyMapOps(goalId, input.expectedRev, ops)
          // 归档知识点会连带删掉它两端的前置线，也算改了前置
          const remind = view.phase === 'blueprint-draft' && ops.some(({ op }) => op === 'link' || op === 'unlink' || op === 'archive')
          const next = nextHint(view)
          return toJson({
            ok: true,
            rev: map.rev,
            conceptCount: map.concepts.filter((c) => !c.archived).length,
            edgeCount: map.edges.length,
            phase: view.phase,
            next: remind ? `${next} ${REPLAN_PREREQUISITE_HINT}` : next,
          })
        }),
    }),

    defineTool({
      name: 'tutor_ask',
      description: `Ask ONE diagnostic question. List 1–${MAX_PROBE_CONCEPTS} directly tested concepts; the judgment applies to each. Write the question and options in the language of the learner’s original goal and recent messages. Use actual newlines in the question and options and put code in fenced blocks (\`\`\`). Fails if another probe is still unanswered. After success, wait for the learner without repeating the question.`,
      parameters: parameterSpec(AskArgsSchema),
      output: toolOutput,
      presentCall: (args) => ({ card: 'generic', title: 'Diagnostic question', kind: 'other', rawInput: args }),
      execute: (raw, exec) =>
        runGuarded('tutor_ask', exec, async ({ sessionId, goalId }) => {
          const input = parseOrThrow(AskArgsSchema, raw)
          const { probe, view } = await store.createProbe(goalId, sessionId, {
            conceptIds: input.conceptIds,
            kind: input.kind,
            question: normalizeModelText(input.question),
            ...(input.options === undefined ? {} : { options: input.options.map(normalizeModelText) }),
            intent: input.intent,
          })
          return toJson({
            ok: true,
            probeId: probe.id,
            seq: probe.seq,
            kind: probe.kind,
            conceptIds: probe.conceptIds,
            question: probe.question,
            ...(probe.options === undefined ? {} : { options: probe.options }),
            message: 'The question card is already shown to the learner. Do not repeat it; stop and wait for the learner to answer.',
            next: nextHint(view),
          })
        }),
    }),

    defineTool({
      name: 'tutor_judge',
      description: 'Judge a captured learner answer. Write reason and misconception in the language of the learner’s original goal and recent messages. Describe what the answer shows or omits in reason without giving the correct answer. Solid is stored as claimed for self-rate and partial for choice. A misconception verdict requires the learner’s specific mistaken belief.',
      parameters: parameterSpec(JudgeArgsSchema),
      output: toolOutput,
      presentCall: (args) => ({ card: 'generic', title: 'Evaluate answer', kind: 'other', rawInput: args }),
      execute: (raw, exec) =>
        runGuarded('tutor_judge', exec, async ({ goalId }) => {
          const input = parseOrThrow(JudgeArgsSchema, raw)
          const { misconception } = input
          if (input.verdict === 'misconception' && !misconception?.trim()) {
            throw new Error('invalid arguments: misconception: must be a non-empty string when verdict is "misconception"')
          }
          const { probe, storedVerdict, selfRateDowngraded, choiceDowngraded, view } = await store.judgeProbe(goalId, {
            probeId: input.probeId,
            verdict: input.verdict,
            reason: normalizeModelText(input.reason),
            ...(input.verdict === 'misconception' && misconception ? { misconception: normalizeModelText(misconception.trim()) } : {}),
          })
          const active = view.concepts.filter((c) => !c.archived)
          const covered = active.filter(isConceptCovered).length
          return toJson({
            ok: true,
            probeId: probe.id,
            storedVerdict,
            selfRateDowngraded,
            choiceDowngraded,
            updatedConcepts: view.concepts
              .filter((c) => probe.conceptIds.includes(c.id))
              .map((c) => ({
                id: c.id,
                status: c.status,
                probeCount: c.probeCount,
                ...(c.blockedBy !== undefined && c.blockedBy.length > 0 ? { blockedBy: c.blockedBy } : {}),
              })),
            coverage: { covered, total: active.length },
            phase: view.phase,
            next: nextHint(view),
          })
        }),
    }),

    // defineTool 在进入 execute 之前拦截形状错误。蓝图需要先检查绑定，再把这类错误也计入连续失败。
    {
      name: 'tutor_blueprint',
      description: BLUEPRINT_DESCRIPTION,
      parameters: { ...parameterSchemaSpecToJsonSchema(parameterSpec(BlueprintArgsSchema)) },
      output: toolOutput,
      presentCall: presentBlueprint,
      execute: async (raw, exec) => runBlueprint(store, guard, requireLink(exec), raw),
    },
  ]
}
