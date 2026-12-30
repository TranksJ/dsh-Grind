/** 开课时选资料：只用自己带来的教材/试卷，或者不用资料直接开始。 */
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'

import type { SelectionState } from '../../model/book/textbook.js'
import type { Course } from '../../model/course/types.js'
import { DropHere, PaperPicker, useDropping } from '../book/picker.js'
import { useBookText } from '../book/text.js'
import { borrowTray, broughtNow, closeDraft, trayState, useTray } from '../book/tray.js'
import { Choice } from '../ui/answer.js'
import { TutorFace, TutorFigure } from '../ui/tutor.js'
import { useChoiceKeys } from './parts.js'
import { chooseBooks, useCourse } from './state.js'
import { useCourseText } from './text.js'
import { Line } from '../ui/words.js'

const CHOICES = [0, 2] as const

function Desk({ course, selection }: { course: Course; selection: SelectionState }): ReactNode {
  const { sessionId, locale } = course
  const { step } = selection
  const zh = locale === 'zh'
  const books = useBookText()
  const { busy } = useCourse()
  useLayoutEffect(() => { borrowTray(sessionId, selection.draft) }, [sessionId, selection.draft])
  const tray = useTray()
  const { catches, over } = useDropping()
  const ready = trayState(tray)
  const finish = async (use: boolean): Promise<void> => {
    if (await chooseBooks(use ? 'use' : 'skip', use ? broughtNow()?.books : undefined)) closeDraft(sessionId)
  }
  return <section className="dt2-book-desk" {...catches}>
    <div className="dt2-biblio-actions">
      <button type="button" className="dt2-btn dt2-btn-quiet" disabled={busy} data-dt2-action="skip-books" onClick={() => void finish(false)}>{zh ? '暂时不用资料，直接开始' : 'Start without material'}</button>
    </div>
    <div className="dt2-grill-card dt2-book-drop">
      <b>{step === 'own' ? (zh ? '把教材或试卷拖到这里' : 'Drop your textbook or exam papers here') : step === 'find' ? (zh ? '把教材或试卷拖到这里' : 'Drop your textbook or exam papers here') : (zh ? '把教材或试卷拖到这里' : 'Drop your textbook or exam papers here')}</b>
      <p className="dt2-muted">{zh ? '文件留在本机。导师读到哪几页，才把那几页的文字发给模型。试卷会用来分考点、挑复习内容。' : 'Files stay on this device. Only the pages the tutor reads go to the model. Exam papers are used to group questions by topic.'}</p>
      <PaperPicker textbook topic={course.topic} />
      {ready === 'folder' && <p className="dt2-muted">{books.folderFirst}</p>}
      {ready === 'pick' && <p className="dt2-muted">{zh ? '勾选想学的章节。' : 'Choose the chapters to study.'}</p>}
      {ready !== 'none' && <button type="button" className="dt2-btn dt2-btn-accent" disabled={busy || ready !== 'ready'} data-dt2-action="use-books" onClick={() => void finish(true)}>{zh ? '照选好的内容排课' : 'Plan from my selection'}</button>}
    </div>
    {over && <DropHere textbook />}
  </section>
}

export function FindBooks({ course, selection }: { course: Course; selection: SelectionState }): ReactNode {
  const { busy, error } = useCourse()
  const copy = useCourseText()
  const zh = course.locale === 'zh'
  const ask = selection.step === 'ask'
  const pick = (at: number): void => {
    const choice = CHOICES[at]
    void chooseBooks(choice === 2 ? 'skip' : 'own')
  }
  useChoiceKeys(CHOICES.length, ask && !busy, pick)
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { title.current?.focus({ preventScroll: true }) }, [selection.step])
  return <div className="dt2-grill dt2-find" data-dt2-course="textbooks">
    <TutorFigure />
    <div className="dt2-grill-main">
      <div className="dt2-grill-say"><TutorFace size={34} /><div>
        <h2 className="dt2-grill-q" tabIndex={-1} ref={title}>{ask ? (zh ? '要不要用你自己上传的教材或试卷来学？' : 'Would you like to use your own textbook or exam papers?') : selection.step === 'own' ? (zh ? '把教材或试卷放进来，选好章节' : 'Add your textbook or exam papers and choose the chapters') : (zh ? '选好的资料' : 'Your material')}</h2>
        <p className="dt2-muted"><Line text={course.topic} /></p>
      </div></div>
      {ask ? <div className="dt2-grill-card dt2-grill-options">
        {CHOICES.map((choice, at) =>
          <Choice key={choice} index={at} disabled={busy} data-dt2-book-choice={choice} onPick={() => pick(at)}>{(zh ? ['我有教材或试卷，放进来', '暂时不用资料，直接讲'] : ['Add my textbook or exam papers', 'Start without material'])[at]}</Choice>)}
      </div> : <Desk course={course} selection={selection} />}
      {error && <p className="dt2-error" role="alert">{copy.failed}</p>}
    </div>
  </div>
}
