/** 独立版不接书店/教材目录检索；找书入口仍可保留，但不会联网搜。 */
import type { Context } from '../runtime/context.js'
import type { Title } from '../../model/book/textbook.js'
import type { Course } from '../../model/course/types.js'
import { catalog, profile } from './catalog.js'
import { topics } from './topics.js'

type Result = { sources: { url: string }[] }
export type Search = (sessionId: string, query: string, signal: AbortSignal) => Promise<Result | undefined>

export function hostSearch(_ctx: Context): Search {
  return async () => undefined
}

const fallback: Record<string, Title['subject']> = {
  topology: 'math', diffgeom: 'math', numberTheory: 'math', pde: 'math',
  fluids: 'physics', electronics: 'physics', materials: 'chem', engineering: 'physics',
  atmospheric: 'earth', soil: 'earth', gis: 'earth', botany: 'bio', zoology: 'bio', anatomy: 'bio', immunology: 'bio',
  compilers: 'cs', software: 'cs', graphics: 'cs',
}
const subjects = { math: 'Mathematics', physics: 'Physics', chem: 'Chemistry', bio: 'Biology', cs: 'Computer science', stats: 'Statistics', earth: 'Earth science' }
const levels = { middle: 'middle school', high: 'high school', college: 'undergraduate', advanced: 'advanced undergraduate', unspecified: '' }

export function searchFor(course: Course) {
  const choice = course.textbooks
  const topic = choice?.topic
  if (!topic || !Object.hasOwn(topics, topic) || choice?.step !== 'find' || (choice.cards?.length ?? 0) >= 2) return
  const subject = catalog.find((book) => book.chapters[topic])?.subject ?? fallback[topic]
  if (!subject) return
  const { level, language } = profile(course)
  const query = [subjects[subject], topics[topic]![1], levels[level], language === 'zh' ? '中文 教材' : 'English textbook'].join(' ')
  return { topic, subject, query }
}

export type Outcome = { status: 'done' | 'unavailable' | 'empty' | 'failed'; books: Title[] }
export async function findOnline(course: Course, search: Search | undefined, signal: AbortSignal, _check?: unknown): Promise<Outcome> {
  if (!searchFor(course) || !search) return { status: 'unavailable', books: [] }
  signal.throwIfAborted()
  return { status: 'unavailable', books: [] }
}
