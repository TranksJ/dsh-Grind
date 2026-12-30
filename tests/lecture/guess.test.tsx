// @vitest-environment jsdom
/** 先猜再讲：猜不猜由学习者选；差在哪由程序算；不打分；选过就不再问。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sharedOf } from '../../src/host/lecture/share.js'
import { checkTex } from '../../src/host/lecture/tools.js'
import { checkSteps, salvage } from '../../src/model/lecture/check.js'
import { barsStep, barsTop, GUESS_POINTS, guessFits, guessXs, judge, nailed, verdictText } from '../../src/model/lecture/guess.js'
import { stateSummary } from '../../src/model/lecture/guide.js'
import { layoutPlot } from '../../src/model/lecture/layout.js'
import { SegmentSchema } from '../../src/model/lecture/schema.js'
import type { Action, BarsAction, Guess, LectureView, PlotAction, Segment, Step } from '../../src/model/lecture/types.js'
import type { LectureApi } from '../../src/client/lecture/api.js'
import { LecturePlayer } from '../../src/client/lecture/player.js'
import { setBoardPrefs } from '../../src/client/lecture/prefs.js'
import { TurnNote } from '../../src/client/lecture/views/guess.js'
import { Stage } from '../../src/client/lecture/views/stage.js'
import { setLocale } from '../../src/client/text.js'

const at = '2026-12-25T00:00:00.000Z'
const tea: PlotAction = { type: 'plot', id: 'tea', fn: '20 + 70 * e^(-0.09 * x)', xMin: 0, xMax: 40, label: '茶的温度', guess: '它会怎么凉下来？先画一笔。' }
const cups: BarsAction = { type: 'bars', id: 'cups', unit: '度', items: [{ label: '马克杯', value: 48 }, { label: '保温杯', value: 86 }, { label: '碗', value: 33 }], guess: '另外两个你来猜。' }
const draw = (action: PlotAction, fn: (x: number) => number): number[] => guessXs(action).map(fn)
const step = (say: string, action?: Action): Step => ({ say, ...(action ? { do: action } : {}) })
const segment = (part: Partial<Segment> = {}): Segment => ({
  v: 1, id: 's1', sessionId: 'sess', seq: 1, kind: 'lesson', title: '热茶', createdAt: at, last: true,
  steps: [step('桌上有一杯九十度的茶。', { type: 'write', id: 'cup', text: '茶 90 度' }), step('一开始掉得最猛。', tea), step('讲完了。')], ...part,
})
const lecture = (segments: Segment[], step = 0): LectureView => ({ lecture: { v: 1, sessionId: 'sess', topic: '热茶', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step } }, segments })

describe('差在哪', () => {
  const say = (guess: number[], action: PlotAction | BarsAction = tea): string => verdictText(action, guess, 'zh')
  const real = (x: number): number => 20 + 70 * Math.exp(-0.09 * x)
  it('画得差不多就说画中了，不挑毛病', () => {
    expect(judge(tea, draw(tea, real))).toEqual({ kind: 'close' })
    expect(say(draw(tea, (x) => real(x) + 4))).toBe('你几乎画中了。')
  })
  it('画成直线：说清楚是先快后慢，还是先慢后快，还是会拐弯', () => {
    expect(say(draw(tea, (x) => 90 - 1.7 * x))).toBe('你画得差不多是一条直线。其实它降得先快后慢。')
    const grow: PlotAction = { type: 'plot', id: 'g', fn: 'e^x', xMin: 0, xMax: 3, guess: '画' }
    expect(say(draw(grow, (x) => 1 + 6.36 * x), grow)).toContain('升得先慢后快')
    const bowl: PlotAction = { type: 'plot', id: 'b', fn: 'x^2 - 4*x + 5', xMin: 0, xMax: 4, guess: '画' }
    expect(say(draw(bowl, () => 5), bowl)).toContain('中间会拐弯')
  })
  it('方向反了：说是哪一段反了；挨着的几段合起来说', () => {
    expect(judge(tea, draw(tea, (x) => 90 + x))).toMatchObject({ kind: 'turned', from: 0, up: false })
    const bowl: PlotAction = { type: 'plot', id: 'b', fn: 'x^2 - 4*x + 5', xMin: 0, xMax: 4, guess: '画' }
    expect(judge(bowl, draw(bowl, (x) => 5 - x))).toMatchObject({ kind: 'turned', to: 4, up: true })
    expect(say(draw(bowl, (x) => 5 - x), bowl)).toMatch(/^横轴从 2\.7 到 4 这一段，你画的是往下走，其实是往上走。$/)
    const line: PlotAction = { type: 'plot', id: 'l', fn: '2 * x', xMin: 0, xMax: 3, guess: '画' }
    expect(judge(line, draw(line, (x) => -2 * x))).toEqual({ kind: 'turned', from: 0, to: 3, up: true })
  })
  it('方向和弯都对，只是高低差得多：说差得最多的那一点', () => {
    const verdict = judge(tea, draw(tea, (x) => 60 + 30 * Math.exp(-0.09 * x)))
    expect(verdict).toMatchObject({ kind: 'gap', sound: true, at: 40 })
    expect(verdictText(tea, draw(tea, (x) => 60 + 30 * Math.exp(-0.09 * x)), 'zh')).toMatch(/^大方向对了。差得最多的是横轴 40 那里：你画到 60\.8，其实是 21\.9。$/)
  })
  it('柱子：大小猜反了先说反了；没反就说差得最多的那根；第一根是给的，不算', () => {
    expect(say([48, 86, 34], cups)).toBe('你几乎都猜中了。')
    expect(say([48, 40, 33], cups)).toBe('你猜「保温杯」比「马克杯」小，其实它更大，是 86 度。')
    expect(say([48, 60, 33], cups)).toBe('差得最多的是「保温杯」：你猜 60 度，其实是 86 度。')
    expect(say([0, 86, 33], cups)).toBe('你几乎都猜中了。')
  })
  it('选了直接听就没有这句话；英文那份说的是同一件事；从不出现分数', () => {
    expect(verdictText(tea, null, 'zh')).toBe('')
    expect(verdictText(tea, draw(tea, (x) => 90 - 1.7 * x), 'en')).toBe('You drew it almost as a straight line. It really falls fast at first and then slows down.')
    for (const locale of ['zh', 'en'] as const) for (const slope of [-3, -1.7, 0, 1, 2]) expect(verdictText(tea, draw(tea, (x) => 90 + slope * x), locale)).not.toMatch(/分|正确率|score|%|correct|掌握/)
  })
})

describe('不把答案漏出去', () => {
  it('起点上下都有地方可以画，猜往哪边都行；不会是负的东西不往零下留', () => {
    const up: PlotAction = { type: 'plot', id: 'u', fn: '30 + x^2', xMin: 0, xMax: 10, guess: '画' }
    const range = (plot: ReturnType<typeof layoutPlot>): number[] => [plot.frame.bottom, plot.frame.top].map((y) => (y - plot.toY(0)) / (plot.toY(1) - plot.toY(0)))
    expect(range(layoutPlot(up, 600))[0]).toBeGreaterThan(20)
    expect(range(layoutPlot(up, 600, [], true))[0]).toBeCloseTo(0)
    expect(range(layoutPlot(tea, 600, [], true))[1]).toBeGreaterThan(115)
    expect(range(layoutPlot({ ...up, fn: 'x - 5' }, 600, [], true))[0]).toBeLessThan(-8)
  })
  it('柱子能拖到比最长的还长一截，一格是个整齐的数', () => {
    expect(barsTop(cups)).toBeGreaterThanOrEqual(86 * 1.4)
    expect(barsTop({ items: [{ label: 'a', value: 0 }, { label: 'b', value: 0 }] })).toBe(1)
    for (const most of [0.003, 0.7, 4, 86, 300_000]) {
      const step = barsStep({ items: [{ label: 'a', value: most }] })
      expect(Number((step / 10 ** Math.floor(Math.log10(step) + 1e-9)).toPrecision(6))).toBeOneOf([1, 2, 5])
      expect(barsTop({ items: [{ label: 'a', value: most }] }) / step).toBeGreaterThan(20)
    }
  })
})

describe('导师写错了就退回', () => {
  const problems = (steps: Step[], kind: 'lesson' | 'answer' = 'lesson'): string[] => checkSteps({ kind, steps, onBoard: new Map(), checkTex }).map(({ message }) => message)
  const intro = step('先看这个。', { type: 'write', id: 'w', text: '茶' })
  it('放对了没话说；第一步、回答里、一段两次、名字里带公式都退回', () => {
    expect(problems([intro, step('讲。', tea)])).toEqual([])
    expect(problems([intro, step('讲。', cups)])).toEqual([])
    expect(problems([step('讲。', tea)])[0]).toContain('sets the scene')
    expect(problems([intro, step('讲。', tea)], 'answer')[0]).toContain('only works in a lesson part')
    expect(problems([intro, step('讲。', tea), step('讲。', cups)])[0]).toContain('one guess per part')
    expect(problems([intro, step('讲。', { ...tea, label: 'T = 20 + 70e^{-0.09x}' })])[0]).toContain('gives the curve away')
    expect(problems([intro, step('讲。', { ...tea, label: '20+70*e^(-0.09x)' })])[0]).toContain('gives the curve away')
    expect(problems([intro, step('讲。', { ...tea, guess: '画 `x`' })])[0]).toContain('read aloud')
    expect(problems([intro, step('讲。', { ...tea, guess: '画出 $x^2$ 的样子' })])).toEqual([])
    expect(problems([intro, step('讲。', { ...tea, fn: '1 / x' })])[0]).toContain('value everywhere')
  })
  it('改不对时只去掉「先猜」，图照画', () => {
    const { steps, dropped } = salvage({ kind: 'lesson', steps: [step('讲。', tea), step('讲。', cups)], onBoard: new Map(), checkTex })
    expect(dropped).toEqual([])
    expect(steps.map(({ do: action }) => (action as PlotAction).guess)).toEqual([undefined, cups.guess])
    expect(steps[0]!.do).toMatchObject({ type: 'plot', fn: tea.fn })
  })
})

describe('播放器', () => {
  const setup = (segments = [segment()], offer = true) => {
    const cursors: number[] = []
    const guessed: [string, Guess][] = []
    const said: string[] = []
    const player = new LecturePlayer({ onCursor: ({ step }) => cursors.push(step), onGuess: (_, target, guess) => guessed.push([target, guess]), verdict: (_, guess) => (guess ? '你画直了。' : '') })
    player.setVoice({ silent: false, speak: (text) => { said.push(text); return () => {} } })
    player.setOffer(offer)
    player.load(segments, { segmentId: 's1', step: 0 })
    return { player, cursors, guessed, said, phase: () => player.getView().phase }
  }
  const guess = draw(tea, (x) => 90 - x)
  it('先空着停下来，说那句邀请，不算讲到了；猜完先说差在哪，再讲', () => {
    const { player, cursors, guessed, said, phase } = setup()
    player.play()
    expect(phase()).toBe('guessing')
    expect(player.heldAt(1)).toBe(true)
    expect(player.elapsedOf(1)).toBe(0)
    expect(said).toEqual([tea.guess!.split('？')[0] + '？'])
    expect(cursors).toEqual([])
    player.play(); player.skip(); player.tick(5000)
    expect(phase()).toBe('guessing')
    player.decide(guess)
    expect(phase()).toBe('playing')
    expect(said.at(-1)).toBe('你画直了。')
    expect(cursors).toEqual([1])
    expect(guessed).toEqual([['tea', guess]])
    expect(player.guessAt(1)).toBe(guess)
  })
  it('选了直接听，就从导师的话讲起；倒回去重听也不再问', () => {
    const { player, guessed, said, phase } = setup()
    player.play()
    player.decide(null)
    expect(said.at(-1)).toBe('一开始掉得最猛。')
    expect(guessed).toEqual([['tea', null]])
    player.restart(); player.skip()
    expect(phase()).toBe('playing')
    expect(guessed).toHaveLength(1)
  })
  it('一直选直接听的人、主页的小窗，从头到尾不停；上次猜过的也不再问', () => {
    for (const it of [setup([segment()], false), setup([segment({ guesses: { tea: null } })]), setup([segment({ guesses: { tea: guess } })])]) {
      it.player.play()
      expect(it.phase()).toBe('playing')
      expect(it.guessed).toEqual([])
    }
  })
  it('等人猜的时候，先把这一步要说的话备好，一选就开口', () => {
    const ready: string[][] = []
    const player = new LecturePlayer()
    player.setVoice({ silent: false, speak: () => () => {}, prepare: (texts) => { ready.push([...texts]) } })
    player.setOffer(true)
    player.load([segment({ steps: [step('先听。'), step('因为差得多。', { ...tea, guess: '画一笔。' }), step('完。')] })])
    player.play()
    expect(ready.at(-1)).toEqual(['画一笔。'])
    player.skip()
    expect(player.getView().phase).toBe('guessing')
    expect(ready.at(-1)).toEqual(['因为差得多。'])
  })
  it('正在问的时候改成「直接听」，马上往下讲', () => {
    const { player, phase } = setup()
    player.play()
    player.setOffer(false)
    expect(phase()).toBe('playing')
  })
  it('猜之前先举手问：图还空着，听完回答再回来猜，回答留在板上', () => {
    const { player, phase, guessed } = setup()
    player.play()
    player.interrupt()
    expect(player.elapsedOf(1)).toBe(0)
    player.asked()
    player.load([segment(), segment({ id: 's2', seq: 2, kind: 'answer', title: '答', last: undefined, steps: [step('是普通的杯子。')] })])
    expect(phase()).toBe('playing')
    expect(player.heldAt(1)).toBe(true)
    expect(player.elapsedOf(1)).toBe(0)
    player.skip()
    expect(phase()).toBe('answered')
    player.resume()
    expect(phase()).toBe('guessing')
    player.decide(guess)
    expect(guessed).toHaveLength(1)
    expect(player.getView().beats.map(({ segment: { id } }) => id)).toEqual(['s1', 's1', 's2'])
    player.skip()
    expect(player.getView().beats.at(-1)!.step.say).toBe('讲完了。')
  })
  it('不想问了，回来还是在问要不要试', () => {
    const { player, phase } = setup()
    player.play(); player.interrupt(); player.resume()
    expect(phase()).toBe('guessing')
  })
})

describe('记下来', () => {
  const guess = draw(tea, (x) => 90 - 1.7 * x)
  it('对不上这张图的不收', () => {
    expect(guessFits(tea, guess)).toBe(true)
    expect(guessFits(tea, guess.slice(1))).toBe(false)
    expect(guessFits(tea, [...guess.slice(1), NaN])).toBe(false)
    expect(guessFits({ ...tea, guess: undefined }, guess)).toBe(false)
    expect(guessFits(cups, [1, 2, 3])).toBe(true)
    expect(SegmentSchema.parse(segment({ guesses: { tea: guess, cups: null } })).guesses!.tea).toHaveLength(GUESS_POINTS)
  })
  it('导师备课时看得到猜成了什么样；选了直接听的不提', () => {
    expect(stateSummary(lecture([segment({ guesses: { tea: guess } })], 2))).toContain('before seeing "tea" the learner tried it, and the program told them: "You drew it almost as a straight line.')
    expect(stateSummary(lecture([segment({ guesses: { tea: null } })], 2))).not.toContain('before seeing')
  })
  it('正要猜的时候来提问，提醒导师别说漏；猜过就不提醒了', () => {
    const warned = 'do not give that answer away'
    expect(stateSummary(lecture([segment()], 0))).toContain(warned)
    expect(stateSummary(lecture([segment({ guesses: { tea: null } })], 0))).not.toContain(warned)
    expect(stateSummary(lecture([segment()], 1))).not.toContain(warned)
  })
  it('发给别人的文件里，有导师的邀请，没有自己画的', async () => {
    const lesson = await sharedOf(lecture([segment({ guesses: { tea: guess } })]), { read: async () => undefined })
    expect(lesson.parts[0]!.steps[1]!.do).toEqual(tea)
    expect(JSON.stringify(lesson)).not.toContain('guesses')
  })
})

describe('界面', () => {
  let root: Root
  let sent: [string, Guess][]
  beforeEach(() => {
    ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
    window.matchMedia = (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })) as never
    Element.prototype.scrollTo = (() => {}) as never
    setLocale('zh')
    setBoardPrefs({ trying: 'ask' })
    sent = []
    root = createRoot(document.body.appendChild(document.createElement('div')))
  })
  afterEach(() => { act(() => root.unmount()); document.body.innerHTML = '' })
  const settle = async (ms = 0): Promise<void> => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) }) }
  const $ = (selector: string): HTMLElement => { const el = document.querySelector<HTMLElement>(selector); if (!el) throw new Error(`没有 ${selector}`); return el }
  const press = async (selector: string): Promise<void> => { const el = $(selector); await act(async () => { el.click() }); await settle(20) }
  const key = async (el: HTMLElement, name: string, times = 1): Promise<void> => { for (let i = 0; i < times; i += 1) await act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })) }) }
  const open = async (steps: Step[] = segment().steps, asked = vi.fn(async (_: string) => {})): Promise<typeof asked> => {
    let view = lecture([segment({ steps })])
    const now = async () => ({ view, tutorRunning: true })
    const api = {
      state: now, start: now, more: now, cursor: now, anchor: now, reply: now, question: async (text: string) => { await asked(text); return now() },
      guess: async (id: string, target: string, guess: Guess) => { sent.push([target, guess]); view = { ...view, segments: view.segments.map((s) => (s.id === id ? { ...s, guesses: { [target]: guess && [...guess] } } : s)) }; return now() },
    } as unknown as LectureApi
    await act(async () => { root.render(<Stage api={api} />) })
    await settle(20)
    await press('[data-dt2-wb-act="play"]')
    return asked
  }

  it('两个按钮一样，不劝；选「直接听」就开讲，图上没有多余的线', async () => {
    await open()
    expect([...document.querySelectorAll('.dt2-wb-turn button')].map((el) => [el.textContent, el.className])).toEqual([['我先试试', 'dt2-btn dt2-btn-lg'], ['直接听', 'dt2-btn dt2-btn-lg']])
    expect($('.dt2-wb-invite').textContent).toBe(tea.guess)
    expect($('.dt2-wb-caption').textContent).toContain('轮到你了')
    expect(document.querySelector('[data-dt2-wb-act="skip"]')).toBeNull()
    await press('[data-dt2-wb-act="just-listen"]')
    expect(sent).toEqual([['tea', null]])
    expect($('.dt2-wb-dock').dataset.dt2WbPhase).toBe('playing')
    expect(document.querySelector('.dt2-wb-turn, .dt2-wb-mine')).toBeNull()
  })
  it('自己画（键盘也行）：画到头才能看真的；真的出来以后自己那条还在，写着差在哪，能请导师接着讲', async () => {
    const asked = await open()
    await press('[data-dt2-wb-act="try-first"]')
    const reveal = $('[data-dt2-wb-act="reveal"]') as HTMLButtonElement
    expect(reveal.disabled).toBe(true)
    const layer = $('.dt2-wb-draw rect')
    await key(layer, 'ArrowRight', 5)
    await key(layer, 'ArrowUp', 3)
    expect(reveal.disabled).toBe(true)
    await key(layer, 'ArrowRight', 20)
    expect(reveal.disabled).toBe(false)
    await press('[data-dt2-wb-act="redo-guess"]')
    expect(reveal.disabled).toBe(true)
    await key(layer, 'ArrowRight', 20)
    await press('[data-dt2-wb-act="reveal"]')
    expect(sent).toHaveLength(1)
    expect(sent[0]![1]).toHaveLength(GUESS_POINTS)
    expect(sent[0]![1]![0]).toBeCloseTo(90)
    const { textContent: said } = $('.dt2-wb-caption')
    expect(said).toMatch(/^你画得差不多是一条直线|^大方向|^差得最多/)
    await press('[data-dt2-wb-act="skip"]')
    expect(document.querySelectorAll('.dt2-wb-mine')).toHaveLength(1)
    expect($('.dt2-wb-turn-note').textContent).toContain(said!)
    await press('[data-dt2-wb-act="why-mine"]')
    expect(asked).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^刚才那张图我先猜了一下。.*请讲讲我是哪里想错了。$/))
    expect($('.dt2-wb-dock').dataset.dt2WbPhase).toBe('interrupted')
    // 正在等回答，不能再点一次
    expect(document.querySelector('[data-dt2-wb-act="why-mine"]')).toBeNull()
  })
  it('猜完只留一句差在哪，不再显示导师的反应图', async () => {
    await open()
    await press('[data-dt2-wb-act="try-first"]')
    await key($('.dt2-wb-draw rect'), 'ArrowRight', 20)
    await press('[data-dt2-wb-act="reveal"]')
    await press('[data-dt2-wb-act="pause"]')
    await press('[data-dt2-wb-act="skip"]')
    expect(document.querySelector('.dt2-wb-turn-note')).not.toBeNull()
    expect(document.querySelector('.dt2-wb-turn-note .dt2-react')).toBeNull()
    await press('[data-dt2-wb-act="back"]')
    await settle(60)
    expect(document.querySelector('.dt2-wb-turn-note .dt2-react')).toBeNull()
    act(() => root.unmount())
    root = createRoot(document.body.appendChild(document.createElement('div')))
    const even: BarsAction = { ...cups, items: cups.items.map((item) => ({ ...item, value: 48 })) }
    expect(nailed(even, [48, 48, 48])).toBe(true)
    const turn = { waiting: false, live: false, now: true, guess: [48, 48, 48], decide: () => {} }
    await act(async () => { root.render(<TurnNote action={even} turn={turn} label="你猜的" />) })
    expect(document.querySelector('.dt2-wb-turn-note')).not.toBeNull()
    expect(document.querySelector('.dt2-wb-turn-note .dt2-react')).toBeNull()
  })
  it('柱子：第一根是给的，后面的没猜之前是问号，也看不到真的；都拖过才能看', async () => {
    await open([step('先看马克杯。'), step('保温杯几乎不散热。', cups), step('讲完了。')])
    await press('[data-dt2-wb-act="try-first"]')
    const texts = (): (string | null)[] => [...document.querySelectorAll('.dt2-wb-bar-track > b')].map((el) => el.textContent)
    expect(texts()).toEqual(['48度', '?', '?'])
    expect(document.querySelector('.dt2-wb-bars')!.innerHTML).not.toContain('86')
    const [warm, bowl] = [...document.querySelectorAll<HTMLElement>('.dt2-wb-bar-room')]
    await key(warm!, 'ArrowRight', 10)
    expect(($('[data-dt2-wb-act="reveal"]') as HTMLButtonElement).disabled).toBe(true)
    await key(bowl!, 'ArrowRight', 4)
    const guessed = texts()
    await press('[data-dt2-wb-act="reveal"]')
    expect(sent[0]![1]!.map((n) => `${n}度`)).toEqual(guessed)
    await press('[data-dt2-wb-act="skip"]')
    expect(texts()).toEqual(['48度', '86度', '33度'])
    expect($('.dt2-wb-turn-note').textContent).toContain('你猜的')
  })
  it('勾上「以后都这样」就记住：总是直接听的不再停，总是先试的直接就能画；在设置里能改回来', async () => {
    await open()
    await press('.dt2-wb-always input')
    await press('[data-dt2-wb-act="just-listen"]')
    expect(JSON.parse(localStorage.getItem('dsh-diagnostic-tutor:board')!).trying).toBe('listen')
    act(() => root.unmount())
    root = createRoot(document.body.appendChild(document.createElement('div')))
    await open()
    expect($('.dt2-wb-dock').dataset.dt2WbPhase).toBe('playing')
    // jsdom 没有画布。设置页按量不到本机字体的回退路径运行，不依赖系统字体。
    const pen = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    try { await press('[data-dt2-wb-act="tune"]') } finally { pen.mockRestore() }
    await press('[data-dt2-trying="try"]')
    act(() => root.unmount())
    root = createRoot(document.body.appendChild(document.createElement('div')))
    await open()
    expect($('.dt2-wb-turn').dataset.dt2WbTurn).toBe('try')
  })
})
