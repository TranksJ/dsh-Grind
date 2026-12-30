/** 界面固定用简约模式：不显示鲸鱼娘头像、反应和立绘，只在「在想」的时候留一个会动的点。 */
import type { ReactNode } from 'react'

export type Mood = 'calm' | 'talk' | 'think'

/** 简约模式里只在她「在想」的时候留一个会动的点，免得看着像停住了。 */
export function TutorFace({ mood = 'calm' }: { readonly mood?: Mood; readonly size?: number }): ReactNode {
  return mood === 'think' ? <i className="dt2-thinking" aria-hidden="true" /> : null
}

export type Reaction = 'think' | 'aha' | 'right' | 'miss' | 'bye'
/** 上课时的反应不再显示图片，旁边本来就有字说同一件事。 */
export function TutorReaction({ kind }: { readonly kind: Reaction }): ReactNode {
  void kind
  return null
}

/** 主页上每天换一个姿势加油的立绘不再显示。 */
export function CheerFigure({ turn }: { readonly turn: number }): ReactNode {
  void turn
  return null
}

export function TutorFigure(): ReactNode {
  return null
}
