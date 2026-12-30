/** 主页右上角：模型、设置和「关于」。独立版本机运行，不再有群二维码和自动更新。 */
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import { GlassSwitch } from '../ui/glass.js'
import { Icon } from '../ui/icons.js'
import { PlainSwitch } from '../ui/plain.js'
import { useLocale } from '../text.js'
import { SettingsButton } from '../standalone/settings.js'
import { useStudyText } from './text.js'

/** 打包时由 `tsdown.config.ts` 写进来。测试和预览里没有。 */
declare const __GRIND_VERSION__: string | undefined
const VERSION = typeof __GRIND_VERSION__ === 'string' ? __GRIND_VERSION__ : ''

export function About({ now }: { readonly now?: Date }): ReactNode {
  void now
  const copy = useStudyText()
  const { about } = copy
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDialogElement | null>(null)
  useEffect(() => { if (open) box.current?.showModal() }, [open])
  return (
    <>
      <div className="dt2-about-open">
        <SettingsButton />
        <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="about" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="chat" size={16} />{about.open}</button>
      </div>
      {open && (
        <dialog ref={box} className="dt2-about" aria-labelledby="dt2-about-title" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === box.current) box.current.close() }}>
          <div className="dt2-about-body">
            <header>
              <h2 id="dt2-about-title">Grind{VERSION && <small>{VERSION}</small>}</h2>
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-action="close-about" aria-label={about.close} title={about.close} onClick={() => box.current?.close()}><Icon name="close" /></button>
            </header>
            <section>
              <h3>本地独立版</h3>
              <p>课程、教材和练习记录都保存在这台电脑上。模型调用使用你在「设置」里填写的接口和 API Key。</p>
            </section>
            <section className="dt2-about-look"><PlainSwitch locale={locale} /></section>
            <section className="dt2-about-look"><GlassSwitch locale={locale} /></section>
            <p className="dt2-about-credit">{copy.artCredit}</p>
          </div>
        </dialog>
      )}
    </>
  )
}
