/**
 * 液态玻璃：界面固定用这一种外观，主页、课程页、白板一起变。
 *
 * 壁纸插件（dsh-wallpaper、dsh-wallpaper-engine、dsh-skin 都是）的做法是把 DSH 的底色变量改成透明，让后面的画露出来。
 * 我们的字没有底托着就看不清，所以每一页自己看一眼底色还在不在：有壁纸时玻璃让壁纸透出来，没壁纸时玻璃后面铺一片很淡的颜色。
 * 不认插件的名字，只看颜色，换一个壁纸插件也一样管用。
 */
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

import { GLASS_STYLES, SHEETS } from './glass-styles.js'
import { bendEdges } from './lens.js'

/** 底色淡到这个份上，后面的画就看得见了。 */
const SEEN_THROUGH = 0.95
let walled = false
const listeners = new Set<() => void>()
const tell = (): void => { for (const listener of [...listeners]) listener() }
const listen = (listener: () => void): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
const isWalled = (): boolean => walled

export function resetGlassForTests(): void { walled = false; tell() }

/** 浏览器算出来的颜色有多实：`rgba(0, 0, 0, 0)`、`color(srgb 1 1 1 / 0.4)`。没写就是实的。 */
export function solidity(color: string): number {
  const said = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/.exec(color)?.[1] ?? /\/\s*([\d.]+%?)\s*\)$/.exec(color)?.[1]
  return said === undefined ? 1 : said.endsWith('%') ? Number.parseFloat(said) / 100 : Number(said)
}

/**
 * 每一页放一个，放在最前面。它量底色，把结果写在外面那一层上，样式照着变；没有壁纸时，它自己就是玻璃后面那片颜色。
 */
export function Backdrop(): ReactNode {
  const wall = useSyncExternalStore(listen, isWalled, () => false)
  const probe = useRef<HTMLElement | null>(null)
  const [page, setPage] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const at = probe.current
    if (!at) return undefined
    setPage(at.parentElement)
    // 要量的是外面给的底色，量到自己铺的玻璃就以为壁纸没了
    const outside = at.parentElement?.parentElement
    const look = (): void => {
      at.style.backgroundColor = (outside && getComputedStyle(outside).getPropertyValue('--dsw-alias-bg-base').trim()) || '#fff'
      const now = solidity(getComputedStyle(at).backgroundColor) < SEEN_THROUGH
      if (now !== walled) { walled = now; tell() }
    }
    look()
    // 壁纸随时能开能关。它改的是外面某一层的样式，也可能是往 head 里加一张样式表
    let frame = 0
    const later = (): void => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; look() }) }
    const watch = new MutationObserver(later)
    for (let up = outside; up; up = up.parentElement) watch.observe(up, { attributes: true })
    watch.observe(document.head, { childList: true })
    return () => { watch.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  useLayoutEffect(() => {
    if (!page) return
    page.dataset.dt2Back = 'glass'
    page.toggleAttribute('data-dt2-wall', wall)
  }, [page, wall])
  useLayoutEffect(() => (page ? bendEdges(page, SHEETS) : undefined), [page])
  return (
    <>
      <style>{GLASS_STYLES}</style>
      <i ref={probe} hidden />
    </>
  )
}
