/**
 * 圈一下就问：认出圈住了什么、照编号把圈描回去、送到导师那里、回答和圈对得上。
 * 这里没有真的排版，位置是写死的；真的在浏览器里画圈，在 `tools/e2e/learn-walk.mjs` 里。
 */
// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { circleEn, circleZh } from '../../src/client/lecture/circle-text.js'
import { pickedTex, texOf } from '../../src/client/lecture/circle/maths.js'
import { boxesOf, readBoard } from '../../src/client/lecture/circle/read.js'
import { boundsOf, inBox, loopAround, loopsAround, matched, middle, regionOf, takenOf } from '../../src/client/lecture/circle/shape.js'
import type { Box, Dot } from '../../src/client/lecture/circle/shape.js'
import { ringsOf } from '../../src/client/lecture/views/pen.js'
import { Stage } from '../../src/client/lecture/views/stage.js'
import { setLocale } from '../../src/client/text.js'
import { tex as renderTex } from '../../src/client/ui/tex.js'
import { stateSummary, stepAt } from '../../src/model/lecture/guide.js'
import { CircledSchema } from '../../src/model/lecture/schema.js'
import type { LectureApi, StateReply } from '../../src/client/lecture/api.js'
import type { Circled, LectureView, Segment } from '../../src/model/lecture/types.js'
import type { PlayerView } from '../../src/client/lecture/player.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** 围着这个框手画一圈，有点歪，也不完全接上。 */
const around = ({ x, y, w, h }: Box, pad = 6): Dot[] => Array.from({ length: 25 }, (_, i) => {
  const a = -2 + (i / 24) * Math.PI * 1.95
  const wobble = 1.12 + 0.05 * Math.sin(i)
  return { x: x + w / 2 + Math.cos(a) * (w / 2 + pad) * wobble, y: y + h / 2 + Math.sin(a) * (h / 2 + pad) * wobble }
})

describe('圈的形状', () => {
  it('没接上的圈也算圈；一横算划线，要的是线上面的字；点一下就是点一下', () => {
    const ring = regionOf(around({ x: 100, y: 100, w: 60, h: 20 }))
    expect(ring.kind).toBe('loop')
    expect(ring.has({ x: 130, y: 110 })).toBe(true)
    expect(ring.has({ x: 220, y: 110 })).toBe(false)
    const line = regionOf(Array.from({ length: 20 }, (_, i) => ({ x: 100 + i * 6, y: 200 + (i % 2) })))
    expect(line.kind).toBe('line')
    expect(line.has({ x: 150, y: 190 })).toBe(true)
    expect(line.has({ x: 150, y: 215 })).toBe(false)
    expect(regionOf([{ x: 5, y: 5 }, { x: 7, y: 6 }]).kind).toBe('tap')
  })

  it('圈蹭到旁边的字不算；只圈住半个、没有别的，就算它', () => {
    const row = [0, 1, 2, 3].map((i) => ({ x: i * 10, y: 0, w: 10, h: 16 }))
    const upTo = (right: number) => ({ kind: 'loop' as const, box: { x: 9, y: -4, w: right - 9, h: 24 }, has: ({ x }: Dot) => x >= 9 && x <= right })
    expect(takenOf(row, upTo(26))).toEqual([false, true, false, false])
    expect(takenOf(row, upTo(16))).toEqual([false, true, false, false])
    expect(takenOf(row, upTo(41))).toEqual([false, true, true, true])
  })

  it('圈画得松，旁边窄窄的字整个进来了：看两头留的空匀不匀', () => {
    // 「70e」：7、0、e 各宽 8，前面隔开一点有个加号
    const row = [{ x: 80, y: 0, w: 12, h: 16 }, { x: 96, y: 0, w: 8, h: 16 }, { x: 104, y: 0, w: 8, h: 16 }, { x: 112, y: 0, w: 8, h: 16 }]
    const loose = (from: number, to: number) => ({ kind: 'loop' as const, box: { x: from, y: -8, w: to - from, h: 32 }, has: ({ x }: Dot) => x >= from && x <= to })
    expect(takenOf(row, loose(89, 119))).toEqual([false, true, true, false])
    expect(takenOf(row, loose(88, 121))).toEqual([false, true, true, false])
    // 真的想圈「70e」：两头一样匀，就都要
    expect(takenOf(row, loose(89, 127))).toEqual([false, true, true, true])
    // 贴着画也不会丢字
    expect(takenOf(row, loose(95, 121))).toEqual([false, true, true, true])
    // 只想圈 0，两边的都被切到
    expect(takenOf(row, loose(97, 119))).toEqual([false, false, true, false])
  })

  it('描出来的圈包住整个框；手画的那一笔重新取点以后，和它一一对上', () => {
    for (const box of [{ x: 40, y: 40, w: 18, h: 16 }, { x: 40, y: 40, w: 300, h: 22 }, { x: 40, y: 40, w: 220, h: 180 }]) {
      const loop = loopAround(box)
      const own = boundsOf(loop)
      expect(own.x).toBeLessThan(box.x)
      expect(own.y).toBeLessThan(box.y)
      expect(own.x + own.w).toBeGreaterThan(box.x + box.w)
      expect(own.y + own.h).toBeGreaterThan(box.y + box.h)
      const from = matched(around(box).reverse(), loop)
      expect(from).toHaveLength(loop.length)
      // 反着画的圈也对得上：每个点都不用跑到对面去
      const far = Math.max(...from.map((dot, i) => Math.hypot(dot.x - loop[i]!.x, dot.y - loop[i]!.y)))
      expect(far).toBeLessThan(Math.max(box.w, box.h) * 0.6 + 12)
    }
  })

  it('同一行合成一个圈；两行错得开就各画一个', () => {
    const word = (x: number, y: number): Box => ({ x, y, w: 16, h: 18 })
    expect(loopsAround([word(0, 0), word(16, 1), word(32, 0)])).toHaveLength(1)
    expect(loopsAround([word(300, 0), word(316, 0), word(0, 28), word(16, 28)])).toHaveLength(2)
    expect(loopsAround([word(0, 0), word(16, 0), word(0, 28), word(16, 28)])).toHaveLength(1)
    expect(loopsAround([])).toEqual([])
  })
})

/** 一块摆好了位置的板。`data-box` 写着 x y w h。 */
function sheet(html: string): HTMLElement {
  const el = document.createElement('div')
  el.innerHTML = html
  document.body.append(el)
  return el
}
const letters = (text: string, y: number, u0 = 0): string => `<div class="dt2-wb-line" data-box="0 ${y} 400 24"><span class="dt2-wb-line-body">${[...text].map((ch, i) => `<span data-u="${u0 + i}" class="dt2-wb-on" data-box="${i * 16} ${y} 16 20">${ch}</span>`).join('')}</span></div>`
let rects: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  rects = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x = 0, y = 0, w = 0, h = 0] = (this.getAttribute('data-box') ?? '0 0 0 0').split(' ').map(Number)
    return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y, toJSON: () => ({}) } as DOMRect
  })
})
afterEach(() => { rects.mockRestore(); document.body.innerHTML = '' })
const read = (el: Element, dots: readonly Dot[], names = circleZh.spots): Circled | null => readBoard(el, regionOf(dots), names)

describe('认出圈住了什么', () => {
  const note = `<div data-at="s1:0" data-box="0 0 400 60">${letters('地址先发，数据后回。', 0)}${letters('CPU 要等 42 拍', 30, 10)}</div>`
  it('便签上的几个字：两头的标点不算，英文和数字不切开，带上那一整行', () => {
    const el = sheet(note)
    expect(read(el, around({ x: 80, y: 0, w: 64, h: 20 }, 2))).toEqual({ at: 's1:0', spots: ['u5-8'], words: '「数据后回」', within: '地址先发，数据后回。' })
    // 从「，」圈到「据」：逗号去掉
    expect(read(el, around({ x: 64, y: 0, w: 48, h: 20 }, 2))?.words).toBe('「数据」')
    // 只圈到 P 这一个字母，也算整个 CPU
    expect(read(el, around({ x: 16, y: 30, w: 16, h: 20 }, 1))?.words).toBe('「CPU」')
    // 点一下，就是点到的那一整行
    expect(read(el, [{ x: 40, y: 10 }])?.words).toBe('「地址先发，数据后回」')
    expect(read(el, around({ x: 600, y: 300, w: 30, h: 30 }))).toBeNull()
  })

  it('多绕了一圈，叠着的地方也算圈住了', () => {
    const once = around({ x: 80, y: 0, w: 64, h: 20 }, 2)
    expect(read(sheet(note), [...once, ...once])?.words).toBe('「数据后回」')
  })

  it('一个大圈圈住好几样，全都算，照板上的先后说；只蹭到边的不带上', () => {
    const two = `<div data-at="s1:0" data-box="0 0 400 24">${letters('先看这句', 0)}</div><div data-at="s1:1" data-box="0 40 400 24">${letters('再看这句', 40)}</div>`
    const el = sheet(two)
    const all = read(el, around({ x: 0, y: 0, w: 70, h: 62 }, 14))!
    expect(all.words).toBe('「先看这句」、「再看这句」')
    expect([all.at, ...all.more!.map(({ at }) => at)].sort()).toEqual(['s1:0', 's1:1'])
    expect(CircledSchema.safeParse(all).success).toBe(true)
    const one = read(el, around({ x: 0, y: 0, w: 64, h: 20 }, 3))!
    expect(one).toMatchObject({ at: 's1:0', words: '「先看这句」' })
    expect(one.more).toBeUndefined()
  })

  it('照编号找得回来，圈描在原来那几个字上', () => {
    const el = sheet(note)
    const { spots } = read(el, around({ x: 80, y: 0, w: 64, h: 20 }, 2))!
    expect(loopsAround(boxesOf(el.querySelector('[data-at]')!, spots))).toEqual([{ x: 80, y: 0, w: 64, h: 20 }])
    expect(boxesOf(el.querySelector('[data-at]')!, ['u90-95', 's不存在', 'z1', 'm9:0-3'])).toEqual([])
  })

  const table = `<div data-at="s1:1" data-box="0 0 300 90"><div class="dt2-wb-table"><table data-box="0 0 300 90"><tbody>
    <tr data-spot="w0" data-name="第 1 行（水, 100）" data-box="0 30 300 30"><td data-spot="d0-0" data-name="第 1 行第 1 列的「水」" data-box="0 30 150 30"></td><td data-spot="d0-1" data-name="第 1 行第 2 列的「100」" data-box="150 30 150 30"></td></tr>
    <tr data-spot="w1" data-name="第 2 行（酒精, 78）" data-box="0 60 300 30"><td data-spot="d1-0" data-name="第 2 行第 1 列的「酒精」" data-box="0 60 150 30"></td><td data-spot="d1-1" data-name="第 2 行第 2 列的「78」" data-box="150 60 150 30"></td></tr></tbody></table></div></div>`
  it('表里的一格、一整行；一整行都圈住了就不一格一格地报', () => {
    const el = sheet(table)
    expect(read(el, around({ x: 150, y: 60, w: 150, h: 30 }, 0))).toEqual({ at: 's1:1', spots: ['sd1-1'], words: '第 2 行第 2 列的「78」' })
    expect(read(el, around({ x: 0, y: 30, w: 300, h: 30 }, 0))).toEqual({ at: 's1:1', spots: ['sw0'], words: '第 1 行（水, 100）' })
    // 在一格里画了个很小的圈，也是那一格
    expect(read(el, around({ x: 200, y: 70, w: 14, h: 10 }, 0))?.spots).toEqual(['sd1-1'])
    expect(read(el, around({ x: 0, y: 0, w: 300, h: 90 }, 8))?.words).toMatch(/^整张图/)
  })

  it('图上空着的地方说得出在哪一角，编号按图的大小记，图变大了也找得到', () => {
    const el = sheet('<div data-at="s1:2" data-box="0 0 300 300"><figure class="dt2-wb-figure"><svg data-box="0 0 300 300"></svg></figure></div>')
    const caught = read(el, around({ x: 230, y: 20, w: 30, h: 30 }, 0))!
    expect(caught.words).toBe('图的右上角')
    const item = el.querySelector('[data-at]')!
    const [before] = boxesOf(item, caught.spots)
    item.setAttribute('data-box', '0 0 600 600')
    const [after] = boxesOf(item, caught.spots)
    expect(after!.x).toBeCloseTo(before!.x * 2, 0)
    expect(after!.w).toBeCloseTo(before!.w * 2, 0)
  })

  it('说给导师听的编号都过得了宿主那边的检查，中英文的名字一样齐', () => {
    for (const spots of [['u3-9'], ['m2:4-6'], ['sangle'], ['le1@0.20-0.60'], ['x0:1.000:3.500'], ['x0:-2.000:-1.250'], ['r0.100,0.200,0.300,0.400'], ['scpu>ram']]) {
      expect(CircledSchema.safeParse({ at: 's1:0', spots, words: '「70」' }).success, spots[0]).toBe(true)
    }
    for (const bad of [{ at: '../x:0', spots: ['u1-2'], words: 'a' }, { at: 's1:0', spots: [], words: 'a' }, { at: 's1:0', spots: ['<img>'], words: 'a' }, { at: 's1:0', spots: ['u1-2'], words: '' }, { at: 's1:0', spots: ['u1-2'], words: 'a'.repeat(1201) }]) {
      expect(CircledSchema.safeParse(bad).success).toBe(false)
    }
    expect(Object.keys(circleEn.spots)).toEqual(Object.keys(circleZh.spots))
    expect(circleEn.circleWays).toHaveLength(circleZh.circleWays.length)
  })
})

describe('公式里的一截写回 TeX', () => {
  const math = (tex: string): Element => { const el = document.createElement('div'); el.innerHTML = renderTex(tex, false); return el.querySelector('math')! }
  const body = (el: Element): Element => el.querySelector('semantics > mrow') ?? el
  const leaves = (el: Element): Element[] => [...body(el).querySelectorAll('mi, mn, mo')]
  const pick = (tex: string, want: RegExp): string => {
    const el = math(tex)
    const all = leaves(el)
    return pickedTex(body(el), new Set(all.filter((leaf) => want.test(leaf.textContent ?? ''))), new Set(all)).trim()
  }
  it('整块照原来的结构写，排出来的字一样', () => {
    for (const tex of ['T = 20 + 70e^{-0.09t}', '\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}', 'n_1\\sin\\theta_1 = n_2\\sin\\theta_2', '\\sum_{i=1}^{n} i']) {
      const el = math(tex)
      expect(math(texOf(body(el))).querySelector('mrow')!.textContent, tex).toBe(body(el).textContent)
    }
  })
  it('只圈住一部分：一个数就是一个数，分数两边都沾到还写成分数', () => {
    expect(pick('T = 20 + 70e^{-0.09t}', /^70$/)).toBe('70')
    expect(pick('\\frac{a+b}{c+d}', /^[ac]$/)).toBe('\\frac{a}{c}')
    expect(pick('\\frac{a+b}{c+d}', /^[ab]$/)).toBe('ab')
    expect(pick('x^{n+1}', /^[xn]$/)).toBe('x^{n}')
  })
})

const at = '2026-01-01T00:00:00.000Z'
const lesson: Segment = { v: 1, id: 's1', sessionId: 'x', seq: 1, kind: 'lesson', title: '变凉', createdAt: at, last: true, steps: [{ say: '先写下来。', do: { type: 'write', id: 'law', text: '咖啡 90 度\n房间 20 度' } }, { say: '就这样。' }] }
const circled: Circled = { at: 's1:0', spots: ['u3-4'], words: '「90」', within: '咖啡 90 度' }
const viewOf = (segments: Segment[], lecture: Partial<LectureView['lecture']> = {}): LectureView => ({ lecture: { v: 1, sessionId: 'x', topic: '咖啡', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step: 0 }, ...lecture }, segments })

describe('导师知道圈的是哪儿', () => {
  it('状态里说清是哪张板书里的什么；答完以后，那段回答记着它', () => {
    const asked = stateSummary(viewOf([lesson], { asked: circled }))
    expect(asked).toContain('The learner circled this on the board and is asking about it: "「90」" in law (write), in the line "咖啡 90 度"')
    expect(stateSummary(viewOf([lesson]))).not.toContain('circled')
    const answer: Segment = { ...lesson, id: 's2', seq: 2, kind: 'answer', title: '90 是一开始的温度', last: undefined, circled }
    expect(stateSummary(viewOf([lesson, answer]))).toContain('answer about what the learner circled: "「90」"')
  })
  it('作废的段、没有的步，都不算在板上', () => {
    expect(stepAt(viewOf([lesson]), 's1:0')).toBe(lesson.steps[0])
    expect(stepAt(viewOf([lesson]), 's1:7')).toBeUndefined()
    expect(stepAt(viewOf([{ ...lesson, dropped: true }]), 's1:0')).toBeUndefined()
  })
})

describe('板上画哪几个圈', () => {
  const answer: Segment = { ...lesson, id: 's2', seq: 2, kind: 'answer', title: '回答', circled, last: undefined }
  const player = (phase: PlayerView['phase'], ids: string[]): PlayerView => ({ phase, beats: ids.map((id) => ({ segment: { id } })) }) as unknown as PlayerView
  it('同一处从圈好到答完只有一个圈；导师停下来没回答，圈就不再装作有人在看', () => {
    const picked = { circled, raw: [] }
    expect(ringsOf(viewOf([lesson]), player('interrupted', ['s1']), picked, false, false)).toMatchObject([{ thinking: false }])
    expect(ringsOf(viewOf([lesson], { asked: circled }), player('interrupted', ['s1']), picked, true, true)).toMatchObject([{ thinking: true }])
    expect(ringsOf(viewOf([lesson], { asked: circled }), player('playing', ['s1']), null, false, true)).toMatchObject([{ thinking: true }])
    expect(ringsOf(viewOf([lesson], { asked: circled }), player('playing', ['s1']), null, false, false)).toEqual([])
    expect(ringsOf(viewOf([lesson, answer]), player('playing', ['s1', 's2']), null, false, false)).toMatchObject([{ thinking: false, answer: 's2' }])
  })
})

describe('上课时圈', () => {
  let root: Root | undefined
  let asked: [string, Circled | undefined][]
  beforeEach(() => {
    setLocale('zh')
    asked = []
    Element.prototype.scrollTo = () => {}
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  })
  afterEach(() => { act(() => root?.unmount()); root = undefined; vi.unstubAllGlobals() })

  const find = (selector: string): HTMLElement | null => document.querySelector(selector)
  const press = (selector: string): Promise<void> => act(async () => { find(selector)!.click(); await Promise.resolve() })
  const pointer = (type: string, { x, y }: Dot): void => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    find('.dt2-wb-line-body')!.dispatchEvent(event)
  }
  const draw = (dots: readonly Dot[]): Promise<void> => act(async () => {
    pointer('pointerdown', dots[0]!)
    for (const dot of dots.slice(1)) pointer('pointermove', dot)
    pointer('pointerup', dots.at(-1)!)
  })

  async function open(shared = false, own = lesson): Promise<void> {
    let view = viewOf([own], { cursor: undefined })
    let running = false
    const now = (): StateReply => ({ view, tutorRunning: running })
    const api: LectureApi = {
      state: async () => now(), start: async () => now(), more: async () => now(), guess: async () => now(), reply: async () => now(), anchor: async () => now(),
      cursor: async (cursor) => { view = { ...view, lecture: { ...view.lecture, cursor } }; return now() },
      question: async (text, spot) => { asked.push([text, spot]); running = true; view = { ...view, lecture: { ...view.lecture, asked: spot } }; return now() },
    }
    const host = document.createElement('div')
    document.body.append(host)
    await act(async () => { root = createRoot(host); root.render(<Stage api={api} shared={shared} />) })
    await press('[data-dt2-wb-act="play"]')
    // 位置写死：第一行的字从左往右排，每个 16 宽
    document.querySelectorAll('[data-at="s1:0"], .dt2-wb-board').forEach((el) => el.setAttribute('data-box', '0 0 600 400'))
    document.querySelectorAll('.dt2-wb-line').forEach((line, row) => {
      line.setAttribute('data-box', `0 ${row * 30} 400 24`)
      line.querySelectorAll('[data-u]').forEach((el, i) => { el.classList.add('dt2-wb-on'); el.setAttribute('data-box', `${i * 16} ${row * 30} 16 20`) })
    })
    Object.defineProperty(find('.dt2-wb-board'), 'clientWidth', { value: 600 })
  }

  it('点「圈一下」，画一圈，看到圈住了什么，点一句就问出去；圈的地方一起送到', async () => {
    await open()
    await press('[data-dt2-wb-act="circle"]')
    expect(find('.dt2-wb-caption')!.textContent).toBe(circleZh.circleHow)
    await draw(around({ x: 48, y: 0, w: 32, h: 20 }, 1))
    expect(find('[data-dt2-wb-caught]')!.textContent).toBe('「90」')
    expect(find('[data-dt2-wb-ring="new"]')).not.toBeNull()
    await press('[data-dt2-wb-way="这是什么意思？"]')
    expect(asked).toEqual([['这是什么意思？', { at: 's1:0', spots: ['u3-4'], words: '「90」', within: '咖啡 90 度' }]])
    expect(find('[data-dt2-wb-ring="thinking"]')).not.toBeNull()
    // 等回答的时候，控制条写着导师正在回答，不再显示鲸鱼娘
    expect(find('.dt2-wb-caption').textContent).toContain('导师正在回答你…')
    expect(document.querySelector('.dt2-wb-dock .dt2-react, .dt2-wb-dock .dt2-face')).toBeNull()
  })

  it('圈到空白就说没圈到，前面圈好的还在；换成打字问，就不带圈的地方', async () => {
    await open()
    await press('[data-dt2-wb-act="circle"]')
    await draw(around({ x: 520, y: 340, w: 20, h: 20 }, 0))
    expect(find('.dt2-wb-caption')!.textContent).toBe(circleZh.circleMissed)
    await draw(around({ x: 48, y: 0, w: 32, h: 20 }, 1))
    await draw(around({ x: 520, y: 340, w: 20, h: 20 }, 0))
    expect(find('[data-dt2-wb-caught]')!.textContent).toBe('「90」')
    expect(find('.dt2-wb-again')!.textContent).toBe(circleZh.circleMissed)
    await act(async () => { find('.dt2-wb-stage')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(find('[data-dt2-wb-question]')).toBeNull()
    await press('[data-dt2-wb-act="circle"]')
    await press('[data-dt2-wb-act="type-instead"]')
    await press('[data-dt2-wb-way]')
    expect(asked.map(([, spot]) => spot)).toEqual([undefined])
  })

  it('讲完了再拿起笔圈：眼前有板书就不动，眼前是空的才滑回去；不圈了回到结尾', async () => {
    await open(false, { ...lesson, last: true })
    for (let i = 0; i < 30 && !find('[data-dt2-wb-end]'); i += 1) await press('[data-dt2-wb-act="skip"]')
    expect(find('[data-dt2-wb-end]')).not.toBeNull()
    Object.defineProperty(find('.dt2-wb-board'), 'clientHeight', { value: 400 })
    const last = [...document.querySelectorAll<HTMLElement>('[data-beat]')].filter((el) => el.dataset.beat !== 'end').at(-1)!
    const moved = vi.fn()
    Element.prototype.scrollTo = moved
    const stop = (): Promise<void> => act(async () => { find('.dt2-wb-stage')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })

    last.setAttribute('data-box', '0 300 600 60') // 往回翻着看，最后一块在屏幕下半边
    await press('[data-dt2-wb-act="circle"]')
    expect(moved).not.toHaveBeenCalled()
    await stop()
    expect(find('[data-dt2-wb-end]')).not.toBeNull()
    expect(moved).toHaveBeenCalledTimes(1)

    last.setAttribute('data-box', '0 -90 600 60') // 停在结尾卡上，最后一块已经翻过去了
    await press('[data-dt2-wb-act="circle"]')
    expect(moved).toHaveBeenCalledTimes(2)
  })

  it('存成文件的课里没有导师，不给圈', async () => {
    await open(true)
    expect(find('[data-dt2-wb-act="circle"]')).toBeNull()
  })
})

it('框的中心在框里', () => { expect(inBox({ x: 1, y: 2, w: 3, h: 4 }, middle({ x: 1, y: 2, w: 3, h: 4 }))).toBe(true) })
