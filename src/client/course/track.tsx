/** 一个单元里的路：一站一节课，弯弯地连过去，一行放不下就掉头走下一行。每一站下面的小点是这节课的知识点。 */
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { LessonView, PointView } from '../../model/course/types.js'
import { Icon } from '../ui/icons.js'
import { Line } from '../ui/words.js'
import { useCourseText } from './text.js'

export type StopState = 'done' | 'now' | 'todo'
export type PointState = 'none' | 'heard' | 'right' | 'missed' | 'unfound'
export const pointState = ({ heard, asked, missed, unfound }: PointView): PointState => (missed ? 'missed' : asked > 0 ? 'right' : unfound ? 'unfound' : heard ? 'heard' : 'none')

export interface Stop { readonly lesson: LessonView; readonly no: number; readonly state: StopState; readonly today: boolean; readonly added: boolean }

const CELL = 124
const CELL_MAX = 176
const ROW = 158
const TOP = 46

/** 每一站的位置。双数行从右往左，走到头正好接上下一行。 */
export function trackLayout(count: number, width: number): { readonly spots: readonly { x: number; y: number }[]; readonly cell: number; readonly height: number; readonly width: number } {
  const fit = Math.max(2, Math.floor(width / CELL))
  const rows = Math.max(1, Math.ceil(count / fit))
  // 分几行就尽量匀着放，不让最后一行只剩一站
  const cols = rows === 1 ? Math.max(1, count) : Math.ceil(count / rows)
  const cell = Math.min(CELL_MAX, width / cols)
  const spots = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const at = i % cols
    const col = row % 2 ? cols - 1 - at : at
    return { x: (col + 0.5) * cell, y: TOP + row * ROW + (at % 2 ? 9 : -9) }
  })
  return { spots, cell, width: cell * cols, height: rows * ROW + 4 }
}
/** 两站之间的一段路。同一行是缓缓的 S 形，换行时从外侧兜过去。 */
export function trackPath(a: { x: number; y: number }, b: { x: number; y: number }, cell: number, outer: number): string {
  if (Math.abs(a.y - b.y) < ROW / 2) { const middle = (a.x + b.x) / 2; return `M${a.x} ${a.y}C${middle} ${a.y} ${middle} ${b.y} ${b.x} ${b.y}` }
  const out = (a.x > outer / 2 ? 1 : -1) * cell * 0.72
  return `M${a.x} ${a.y}C${a.x + out} ${a.y} ${b.x + out} ${b.y} ${b.x} ${b.y}`
}

export function Pips({ marks }: { readonly marks: readonly PointView[] }): ReactNode {
  return <span className="dt2-pips" aria-hidden="true">{marks.map((mark, i) => <i key={i} data-point={pointState(mark)} />)}</span>
}

export function Track({ stops, open, onOpen }: { readonly stops: readonly Stop[]; readonly open: string | null; readonly onOpen: (id: string) => void }): ReactNode {
  const copy = useCourseText()
  const root = useRef<HTMLDivElement | null>(null)
  const [room, setRoom] = useState(640)
  useEffect(() => {
    const el = root.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => { const inner = Math.floor(entry?.contentRect.width ?? 0); if (inner > 0) setRoom(inner) })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const { spots, cell, height, width } = trackLayout(stops.length, room)
  return (
    <div ref={root} className="dt2-track" style={{ height }}>
      <div style={{ width, height }}>
        <svg width={width} height={height} aria-hidden="true">
          {stops.slice(0, -1).map(({ lesson, state }, i) => <path key={lesson.id} data-state={state} d={trackPath(spots[i]!, spots[i + 1]!, cell, width)} />)}
        </svg>
        {stops.map(({ lesson, no, state, today, added }, i) => (
          <button key={lesson.id} type="button" className="dt2-stop" data-dt2-lesson={lesson.id} data-state={state} data-kind={lesson.kind} aria-pressed={open === lesson.id} style={{ left: spots[i]!.x - (cell - 10) / 2, top: spots[i]!.y, width: cell - 10 }} onClick={() => onOpen(lesson.id)}>
            <span className="dt2-stop-dot">
              {state === 'now' ? <Icon name="play" size={22} /> : state === 'done' ? <Icon name="check" size={22} /> : lesson.kind === 'test' ? <Icon name="quiz" size={22} /> : no}
              {(added || today) && <em data-new={added ? '' : undefined}>{added ? copy.more.added : copy.today}</em>}
            </span>
            <span className="dt2-stop-title" title={lesson.en ? `${lesson.title} ${lesson.en}` : undefined}><Line text={lesson.title} /></span>
            {lesson.kind === 'lesson' ? <Pips marks={lesson.marks} /> : lesson.quiz?.done && <span className="dt2-stop-score">{copy.pointScore(lesson.quiz.correct, lesson.quiz.items.length)}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
