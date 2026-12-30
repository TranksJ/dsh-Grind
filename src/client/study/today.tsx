/** 主页最上面：今天几号、鲸鱼娘说一句鼓励的话、DeepSeek 发布多久了、第一次来学是多久以前，还有每天学了多少的格子图。 */
import type { MouseEvent, ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'

import { localDay } from '../../model/course/types.js'
import type { ActivityDay } from '../../model/study.js'
import { useLocale } from '../text.js'
import { Icon } from '../ui/icons.js'
import { CheerFigure } from '../ui/tutor.js'
import { quoteOf } from './quotes.js'
import { serial } from './releases.js'
import { loadActivity, useStudy } from './state.js'
import { useStudyText } from './text.js'

const DAY_MS = 86_400_000
const dateOf = (at: number): string => new Date(at * DAY_MS).toISOString().slice(0, 10)
const WEEKS = 40

/** 五档深浅。听一步算一份，答一题算两份：答题比听讲费劲。 */
export function levelOf(day: ActivityDay | undefined): 0 | 1 | 2 | 3 | 4 {
  const done = day ? day.steps + day.answers * 2 : 0
  return done === 0 ? 0 : done < 10 ? 1 : done < 25 ? 2 : done < 60 ? 3 : 4
}

function Heatmap({ days, today }: { readonly days: readonly ActivityDay[]; readonly today: string }): ReactNode {
  const copy = useStudyText()
  const locale = useLocale()
  const [hover, setHover] = useState<string | null>(null)
  const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])
  const now = serial(today)
  // 1970-01-01 是星期四。中文一周从星期一开始，英文从星期天开始
  const weekday = (now + (locale === 'zh' ? 3 : 4)) % 7
  const start = now - weekday - (WEEKS - 1) * 7
  const name = (date: string): string => new Date(`${date}T00:00`).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en', { month: 'long', day: 'numeric' })
  const month = (date: string): string => new Date(`${date}T00:00`).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en', { month: 'short' })
  const active = days.filter((day) => levelOf(day) > 0).length
  const summary = active === 0 ? copy.noDays : copy.daysLearned(active)
  const told = hover === null ? summary : `${name(hover)} · ${copy.dayDone(byDate.get(hover)?.steps ?? 0, byDate.get(hover)?.answers ?? 0)}`
  return (
    <div className="dt2-heat" onMouseLeave={() => setHover(null)}>
      <div className="dt2-heat-clip" role="img" aria-label={summary} onMouseOver={(event: MouseEvent) => setHover((event.target as HTMLElement).dataset.day ?? null)}>
        <div className="dt2-heat-grid">
          {Array.from({ length: WEEKS }, (_, week) => {
            const first = start + week * 7
            // 这一周里有一号，就在上面标月份
            const turn = Array.from({ length: 7 }, (_, i) => dateOf(first + i)).find((date) => date.endsWith('-01'))
            return (
              <div key={week} className="dt2-heat-week">
                <span>{turn && serial(turn) <= now ? month(turn) : ''}</span>
                {Array.from({ length: 7 }, (_, i) => {
                  const at = first + i
                  const date = dateOf(at)
                  return at > now ? <i key={i} data-future="" /> : <i key={i} data-day={date} data-level={levelOf(byDate.get(date))} data-today={at === now ? '' : undefined} />
                })}
              </div>
            )
          })}
        </div>
      </div>
      <p className="dt2-heat-foot"><span>{told}</span><span className="dt2-heat-key" aria-hidden="true">{copy.fewer}{([0, 1, 2, 3, 4] as const).map((level) => <i key={level} data-level={level} />)}{copy.plenty}</span></p>
    </div>
  )
}

function Fact({ label, big, unit, note }: { readonly label: string; readonly big: string; readonly unit: string; readonly note: string }): ReactNode {
  return (
    <div className="dt2-today-fact">
      <p>{label}</p>
      <p className="dt2-today-big">{big}{unit && <small>{unit}</small>}</p>
      <p>{note}</p>
    </div>
  )
}

export function Today({ now = new Date() }: { readonly now?: Date }): ReactNode {
  const copy = useStudyText()
  const locale = useLocale()
  const { activity } = useStudy()
  const [turns, setTurns] = useState(0)
  useEffect(() => { void loadActivity() }, [])
  const today = localDay(now)
  const at = serial(today)
  const tag = locale === 'zh' ? 'zh-CN' : 'en'
  const short = (date: string): string => new Date(`${date}T00:00`).toLocaleDateString(tag, { month: 'long', day: 'numeric' })
  const quote = quoteOf(locale, at + turns)
  const first = activity?.firstAt ? localDay(new Date(activity.firstAt)) : null
  const since = first === null ? 0 : at - serial(first)
  /** 最近七天，算上今天。 */
  const recent = (activity?.days ?? []).filter((day) => at - serial(day.date) < 7 && levelOf(day) > 0)
  const week = recent.length
  const steps = recent.reduce((sum, day) => sum + day.steps, 0)
  const answers = recent.reduce((sum, day) => sum + day.answers, 0)
  return (
    <section className="dt2-today" data-dt2-today={today}>
      <div className="dt2-today-top">
        <div className="dt2-today-say">
          <h1 className="dt2-today-date">{now.toLocaleDateString(tag, { month: 'long', day: 'numeric' })}<small>{now.toLocaleDateString(tag, { weekday: 'long' })}</small></h1>
          <figure className="dt2-bubble">
            <blockquote key={quote.text}>{quote.text}</blockquote>
            <figcaption>{quote.from}<button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-action="another-quote" aria-label={copy.anotherQuote} title={copy.anotherQuote} onClick={() => setTurns(turns + 1)}><Icon name="refresh" size={16} /></button></figcaption>
          </figure>
        </div>
        <CheerFigure turn={at} />
      </div>
      {/* 记录还没读到，就先空着，不写「0 天」 */}
      <div className="dt2-today-log" data-waiting={activity === null ? '' : undefined}>
        <Heatmap days={activity?.days ?? []} today={today} />
        <div className="dt2-today-facts">
          <Fact label={copy.firstTime} big={since === 0 ? copy.firstToday : String(since)} unit={since === 0 ? '' : copy.daysAgoUnit} note={first === null || since === 0 ? copy.firstTodayNote : copy.firstNote(short(first))} />
          <Fact label={copy.thisWeek} big={String(week)} unit={copy.daysUnit} note={copy.thisWeekNote(steps, answers)} />
        </div>
      </div>
    </section>
  )
}
