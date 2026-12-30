/** 今日回顾的存储：题目都在小测里，这里只记每一题下次哪天再问。 */
import { defineDomain, domainTable } from './runtime/storage.js'
import type { Domain, DomainFacility } from './runtime/storage.js'

import { copyCircuit, copyLab } from '../model/circuit/plan.js'
import { localDay } from '../model/course/types.js'
import { keepsOrder, pointsByPlace } from '../model/options.js'
import { CARDS_MAX, comingUp, dueToday, planRecall, recallId, RecallSchema, turnAfter } from '../model/recall.js'
import type { Planned, RecallCard, RecallRecord, RecallReply, RecallView } from '../model/recall.js'
import type { StudyTopic } from '../model/study.js'
import type { CourseStore } from './course/store.js'

import { carryRows } from './carry.js'
import type { Carried } from './carry.js'

export const RECALL_DOMAIN = 'dtrecall'
const domainDef = defineDomain({
  name: RECALL_DOMAIN,
  version: 1,
  layout: 'per-record',
  invalidRecords: 'backup-and-skip',
  tables: { cards: domainTable<string, RecallRecord>(RecallSchema) },
})

export interface RecallSides {
  readonly course: CourseStore | undefined
  /** 主题现在的名字，还有收起来没有。收起来的、删掉的不问。 */
  readonly topic: (sessionId: string) => StudyTopic | undefined
  readonly onAnswer?: () => void
}

export class Recall {
  #queue: Promise<unknown> = Promise.resolve()
  constructor(private readonly domain: Domain<typeof domainDef>, private readonly sides: RecallSides) {}

  close(): Promise<void> { return this.domain.close() }

  #planned(): Planned[] {
    const { course, topic } = this.sides
    const cards = this.domain.table('cards')
    return (course?.sessionIds() ?? []).flatMap((id) => (topic(id)?.away || topic(id)?.deletedAt ? [] : planRecall(course!.quizzes(id), (key) => cards.get(key))))
  }

  view(today = localDay()): RecallView {
    const planned = this.#planned()
    const cards = dueToday(planned, today).slice(0, CARDS_MAX).map(({ id, quiz, index }): RecallCard => {
      const { sessionId, lessonId } = quiz
      const { question, options, why, circuit, lab } = quiz.questions[index]!
      const lesson = this.sides.course?.view(sessionId)?.lessons.find((entry) => entry.id === lessonId)?.title ?? ''
      return { id, sessionId, lessonId, topic: this.sides.topic(sessionId)?.title ?? '', lesson, question, options, ...(lab && {lab: copyLab(lab)}), ...(circuit&&{circuit:copyCircuit(circuit,true)}), ...(keepsOrder({ question, options, why }) ? { fixed: true } : {}) }
    })
    return { today, cards, coming: comingUp(planned, today) }
  }

  /** 小测里答错的这道题，后来回顾时答对了没有。 */
  settled(sessionId: string, lessonId: string, no: number, index: number): boolean {
    return this.domain.table('cards').get(recallId({ sessionId, lessonId, no }, index))?.right === true
  }

  /** 课真的删掉了，这些题的安排也不留。 */
  async forget(sessionId: string): Promise<void> {
    const cards = this.domain.table('cards')
    await cards.deleteMany([...cards.entries()].flatMap(([key, card]) => (card.sessionId === sessionId ? [key] : [])))
  }

  /** 课换了对话，这些题的安排跟着抄过去。 */
  async carry(from: string, to: string): Promise<Carried> { return { cards: await carryRows(this.domain.table('cards'), from, to) } }

  /** 今天没到时候、或者已经答过的，不再算一次。 */
  answer(id: string, choice: number | null, today = localDay()): Promise<RecallReply | undefined> {
    const run = this.#queue.then(async () => {
      const card = dueToday(this.#planned(), today).find((entry) => entry.id === id)
      const question = card?.quiz.questions[card.index]
      if (!card || !question || (choice !== null && choice >= question.options.length)) return undefined
      const correct = choice === question.right
      const turn = turnAfter(card.step, correct, today)
      await this.domain.table('cards').put(id, { v: 1, id, sessionId: card.quiz.sessionId, ...turn })
      this.sides.onAnswer?.()
      return { right: question.right, why: question.why, ...(question.lab && {lab: copyLab(question.lab)}), ...(question.circuit&&{circuit:copyCircuit(question.circuit)}), correct, due: turn.due, ...(!question.kept && pointsByPlace(question.why, question.options.length) ? { astray: true } : {}) }
    })
    this.#queue = run.catch(() => undefined)
    return run
  }
}

export const openRecall = async (facility: DomainFacility, sides: RecallSides): Promise<Recall> => new Recall(await facility.open(domainDef), sides)
