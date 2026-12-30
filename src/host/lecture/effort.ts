/**
 * 平时回答（举手、圈着问、写的答案、换他来讲）时，让导师想多深。
 *
 * - 举手时当场选了一档的，用那一档；没选，用主页「模型」里给平时回答选的；那里也没选，和这门课备课一样。
 * - 只管这一次回答。答完就换回这门课原来的等级：后面备课不跟着变慢，也不跟着变浅。
 * - 宿主只让整个对话换（`agent.model.select`，从下一步起），所以要自己换回来。原来是哪一档也写进文件：没答完就关了 DSH，下次照样换得回来。
 * - 学习者中途在 DSH 里自己换了模型或等级，以他换的为准，不再去动。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { Context } from '../runtime/context.js'
import { z } from 'zod'

import { lessonKey, splitKey } from '../../model/course/types.js'
import { promised } from '../../model/lecture/guide.js'
import { pending } from '../../model/lecture/pending.js'
import { openRetell } from '../../model/lecture/retell.js'
import type { LectureView } from '../../model/lecture/types.js'
import type { AskEffortReply } from '../../model/own-model.js'
import { PickSchema } from '../../model/own-model.js'
import type { ModelPick } from '../../model/own-model.js'
import type { OwnModels } from '../own-model.js'
import type { LectureStore } from './store.js'

/** 他讲了一遍，等导师听完。 */
export const RETELL = 'retell'
/** `board`：在哪块白板上问的。`was`：这门课原来的。`now`：为这一问换上的。`reply`：等着回应的是哪一段里他写的答案，或者他讲的那一遍；举手的没有。 */
const TurnedSchema = z.object({ board: z.string(), was: PickSchema, now: PickSchema, reply: z.string().optional() })
type Turned = z.infer<typeof TurnedSchema>
/** 宿主给每个对话留的模型开关。旧版没有。 */
interface Switch { current(): ModelPick | undefined; select(next: ModelPick): void }

const pickOf = ({ provider, model, reasoningEffort }: ModelPick): ModelPick => ({ provider, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) })
const same = (a: ModelPick, b: ModelPick): boolean => a.provider === b.provider && a.model === b.model && a.reasoningEffort === b.reasoningEffort
/** 他写的答案、讲的那一遍，导师还没回应。 */
const owed = (view: LectureView, reply: string | undefined): boolean => (reply === RETELL ? openRetell(view.lecture) !== undefined : reply !== undefined && pending(view).ids.includes(reply))

export class AskEfforts {
  readonly #turned = new Map<string, Turned>()
  #saving: Promise<void> = Promise.resolve()

  /** `open`：这门课现在开着哪一节。 */
  constructor(private readonly ctx: Context, private readonly store: Pick<LectureStore, 'view'>, private readonly models: Pick<OwnModels, 'dir' | 'effortsOf' | 'answering'>, private readonly open: (sessionId: string) => string | undefined = () => undefined) {}

  async load(): Promise<this> {
    // 收起插件时，等正在写的写完
    this.ctx.effect(() => () => this.#saving)
    try {
      for (const [id, one] of Object.entries(z.record(z.string(), TurnedSchema).parse(JSON.parse(await readFile(this.#file, 'utf8'))))) this.#turned.set(id, one)
    } catch { /* 没有正换着的 */ }
    return this
  }
  get #file(): string { return join(this.models.dir, 'ask-effort.json') }

  #switch(sessionId: string): Switch | undefined {
    return (this.ctx.get('agents')?.get(sessionId as never) as { readonly model?: Switch } | undefined)?.model
  }

  /** 这门课的模型有哪几档，不另选的话用哪一档。模型不分档、一时问不到，就是空的。 */
  async list(board: string): Promise<AskEffortReply> {
    const { sessionId } = splitKey(board)
    const was = this.#turned.get(sessionId)?.was ?? this.#switch(sessionId)?.current()
    if (!was) return { efforts: [] }
    const { efforts, usual } = await this.models.effortsOf(was)
    const named = (effort: string | undefined): string | undefined => efforts.find(({ id }) => id === effort)?.name
    const answers = named(this.models.answering(was))
    const name = answers ?? named(was.reasoningEffort ?? usual)
    return { efforts, ...(name === undefined ? {} : { now: name }), ...(answers === undefined ? {} : { answers: true }) }
  }

  /** 要回答他了，换上该用的那一档。这个模型没有那一档，就用这门课原来的。`reply` 见 `TurnedSchema`。 */
  async turn(board: string, effort?: string, reply?: string): Promise<void> {
    const { sessionId } = splitKey(board)
    const course = this.#turned.get(sessionId)?.was ?? this.#switch(sessionId)?.current()
    if (!course) return
    const wanted = [effort, this.models.answering(course)].filter((one) => one !== undefined)
    const { efforts } = wanted.length > 0 ? await this.models.effortsOf(course) : { efforts: [] }
    const picked = wanted.find((one) => efforts.some(({ id }) => id === one))
    const model = this.#switch(sessionId)
    const current = model?.current()
    if (!model || !current) return
    const had = this.#turned.get(sessionId)
    const was = had && same(had.now, current) ? had.was : pickOf(current)
    const now = picked === undefined ? was : { ...was, reasoningEffort: picked }
    if (same(now, was)) this.#turned.delete(sessionId)
    else this.#turned.set(sessionId, { board, was, now, ...(reply === undefined ? {} : { reply }) })
    if (!same(now, current)) model.select(now)
    if (had || !same(now, was)) await this.#save()
  }

  /**
   * 答完了就换回来。手还举着、答应的下半截还没讲，先不换；可他要是没等答完就去上别的一节了，也换回来，不能让那一节跟着用。
   * `preparing`：这一回是叫它去备课的。他写的答案一直没回应也不等了，不能让后面的课都跟着用回答那一档。
   */
  settle(sessionId: string, preparing = false): void {
    const had = this.#turned.get(sessionId)
    const model = this.#switch(sessionId)
    if (!had || !model) return
    const view = this.store.view(had.board)
    const open = this.open(sessionId)
    const here = open === undefined || lessonKey(sessionId, open) === had.board
    if (here && view && (view.lecture.raised || promised(view) || (!preparing && owed(view, had.reply)))) return
    this.#turned.delete(sessionId)
    const current = model.current()
    if (current && same(had.now, current)) model.select(had.was)
    void this.#save()
  }

  /** 存不下来不耽误回答，只是中途关了 DSH 就换不回来。 */
  #save(): Promise<void> {
    this.#saving = this.#saving.then(async () => {
      await mkdir(this.models.dir, { recursive: true, mode: 0o700 })
      await writeFile(`${this.#file}.part`, JSON.stringify(Object.fromEntries(this.#turned)), { mode: 0o600 })
      await rename(`${this.#file}.part`, this.#file)
    }).catch(() => undefined)
    return this.#saving
  }
}
