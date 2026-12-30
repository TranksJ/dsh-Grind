/** 独立版前端入口：不依赖 DSH 的插槽，直接用 React 挂载主页、课程/白板和对话。 */
import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'

import type { StudyMode } from '../../model/study.js'
import { BOARD_STYLES } from '../lecture/styles.js'
import { COURSE_STYLES } from '../course/styles.js'
import { Divider, useChatWidth } from '../layout/divider.js'
import { Backdrop } from '../ui/glass.js'
import { Home } from '../study/home.js'
import { RecallPage } from '../study/recall.js'
import { StudyBar } from '../study/bar.js'
import { StudyBoard } from '../study/study-board.js'
import { STUDY_STYLES } from '../study/styles.js'
import { chatOpenIn, loadTopic, loadTopics, setChatOpen, showSide, useStudy } from '../study/state.js'
import { getText, useText } from '../text.js'
import { STYLES } from '../styles.js'
import { createStandaloneStudyHost } from './host.js'
import { ChatPanel } from './chat.js'
import { SettingsButton } from './settings.js'
import { startEventStream, useSessionRev } from './sse.js'
import { bindStudyHost } from '../study/state.js'

const NARROW_WIDTH_PX: Record<StudyMode, number> = { teach: 860, review: 820, course: 860 }

function useContainerWidth(ref: { readonly current: HTMLElement | null }): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const update = (): void => { setWidth(el.getBoundingClientRect().width) }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return width
}

const host = createStandaloneStudyHost()
bindStudyHost(host)
startEventStream()

function Shell(): ReactNode {
  const study = useStudy()
  const currentId = useSyncExternalStore(host.subscribe, host.current, host.current)
  const rev = useSessionRev(currentId)
  const copy = useText()
  const root = useRef<HTMLDivElement | null>(null)
  const width = useContainerWidth(root)

  useEffect(() => {
    void loadTopics()
  }, [rev])

  useEffect(() => {
    if (currentId) void loadTopic(currentId)
  }, [currentId, rev])

  if (study.place === 'recall') {
    return <div className="gr-app" ref={root}><RecallPage openable={() => true} /></div>
  }
  if (study.place !== 'study' || !currentId) {
    return (
      <div className="gr-app" ref={root}>
        <Home />
      </div>
    )
  }
  const topic = study.topics[currentId]
  if (topic === undefined) {
    return (
      <div className="gr-app" ref={root}>
        <div className="dt2-home" data-dt2-root="home"><Backdrop /><style>{STYLES + STUDY_STYLES}</style><div className="dt2-loading" role="status">{copy.loading}</div></div>
      </div>
    )
  }
  if (topic === null || topic.deletedAt) {
    return (
      <div className="gr-app" ref={root}>
        <Home />
      </div>
    )
  }
  const mode = study.peek?.sessionId === currentId ? study.peek.mode : topic.mode
  return (
    <div className="gr-app" ref={root}>
      <Workspace topic={topic} mode={mode} sessionId={currentId} notice={rev} width={width} />
    </div>
  )
}

function Workspace({ topic, mode, sessionId, width }: { readonly topic: NonNullable<ReturnType<typeof useStudy>['topics'][string]>; readonly mode: StudyMode; readonly sessionId: string; readonly notice?: number; readonly width: number }): ReactNode {
  const study = useStudy()
  const copy = useText()
  const { side } = study
  const [chatWidth, setChatWidth] = useChatWidth()
  const narrow = width > 0 && width < NARROW_WIDTH_PX[mode]
  const chatShown = narrow ? side === 'chat' : chatOpenIn(study, mode)
  const column = (id: 'board' | 'chat'): string => ((id === 'chat' ? !chatShown : narrow && chatShown) ? `dt2-${id}-col dt2-hidden` : `dt2-${id}-col`)

  return (
    <div
      className={narrow ? 'dt2-shell dt2-shell-narrow' : 'dt2-shell'}
      data-dt2-root="embedded"
      data-dt2-shown={mode}
      data-dt2-chat={chatShown ? 'shown' : 'hidden'}
      data-dt2-session={sessionId}
    >
      <Backdrop />
      <style>{`html, body, #root, .gr-app { height: 100%; margin: 0; } .gr-app { display: flex; flex-direction: column; min-height: 0; } .gr-app > * { flex: 1 1 auto; min-height: 0; } ${STYLES}${STUDY_STYLES}${BOARD_STYLES}${COURSE_STYLES}`}</style>
      <StudyBar topic={topic} mode={mode} narrow={narrow} />
      <div className="dt2-cols">
        <section className={column('board')} data-dt2-board-col="">
          <StudyBoard sessionId={sessionId} variant="embedded" lectureSignal={useSessionRev(sessionId)} />
        </section>
        {chatShown && !narrow && <Divider whole={width} onWidth={setChatWidth} />}
        <aside className={column('chat')} data-dt2-chat-col="" style={chatWidth === null ? undefined : { '--dt2-chat': `${chatWidth}px` } as CSSProperties}>
          <div className="dt2-chat-head">
            <span>{copy.chatHeading}</span>
            <span className="dt2-row"><SettingsButton /></span>
          </div>
          <ChatPanel sessionId={sessionId} />
        </aside>
      </div>
    </div>
  )
}

function App(): ReactNode {
  return <Shell />
}

const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)
