/**
 * 独立版宿主入口。
 *
 * 启动时由 `standalone.ts` 准备好本地服务（存储、工具注册、系统提示、模型循环、HTTP 服务），
 * 这里负责把课程、白板讲课、复习考试和主线复习的业务模块挂上去。
 */
import type { Context } from './runtime/context.js'
import type { SystemPrompt } from './runtime/prompt.js'
import type { ToolsService } from './runtime/tools.js'
import type { WebServerLike } from './runtime/context.js'

import { ACTIVITY_DOMAIN, openActivity } from './activity.js'
import { bookSide } from './book/mount.js'
import { attachAnswerCapture } from './capture.js'
import { courseRoute, courseTools, mountCoursePrompt, registerCourseHttp } from './course/mount.js'
import type { CourseSide } from './course/mount.js'
import { COURSE_DOMAIN, openCourseStore } from './course/store.js'
import { registerStudyHttp } from './http-study.js'
import { API_PREFIX, registerHttp } from './http.js'
import { Desk } from './lecture/desk.js'
import { AskEfforts } from './lecture/effort.js'
import { registerLectureHttp, registerSoundHttp } from './lecture/mount.js'
import { forgetBackup } from './move-in.js'
import { Pictures } from './lecture/pictures.js'
import { registerPrompt as registerLecturePrompt, wake as wakeLecturer } from './lecture/prompt.js'
import { DOMAIN_NAME as LECTURE_DOMAIN, openLectureStore, type LectureStore } from './lecture/store.js'
import { createRegistry as createLectureRegistry } from './lecture/tools.js'
import { openRecall, RECALL_DOMAIN, type Recall } from './recall.js'
import { OwnModels } from './own-model.js'
import { openRoom } from './room.js'
import { DTUTOR_DOMAIN_NAME, openDtutorStore, type DtutorStore } from './store.js'
import { ASK_INSTEAD, openStudy, STUDY_DOMAIN_NAME, type Study } from './study.js'
import { isTutorRunning, promptSession, registerTutorPrompt, type SystemPromptLike } from './tutor/prompt.js'
import { watchTurns } from './turns.js'
import { createTutorRegistry } from './tutor/tools.js'
import type { DomainFacility } from './runtime/storage.js'

export const name = 'grind-host'
export const inject = ['tools', 'storageDomain']

/** 独立版宿主在启动前已经把 webServer / systemPrompt 放进服务表。 */
export async function apply(ctx: Context): Promise<void> {
  const tools = ctx.get('tools') as ToolsService | undefined
  const facility = ctx.get('storageDomain') as DomainFacility | undefined
  if (!tools || !facility) {
    ctx.logger.error(`[grind] missing required service(s):${tools ? '' : ' tools'}${facility ? '' : ' storageDomain'}`)
    return
  }

  const open = async <T extends { close(): Promise<void> }>(domain: string, effect: string, task: () => Promise<T>): Promise<T | undefined> => {
    try {
      const store = await task()
      ctx.effect(() => () => store.close())
      return store
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      ctx.logger.error(`[grind] could not open storage domain "${domain}": ${reason}. ${effect}`)
      return undefined
    }
  }
  const running = (sessionId: string): boolean => isTutorRunning(ctx, sessionId)
  const [pictures, models] = await Promise.all([new Pictures().open(), new OwnModels(ctx).open()])

  const store = await open<DtutorStore>(DTUTOR_DOMAIN_NAME, 'Plugin loaded inert.', () => openDtutorStore(facility))
  if (!store) return
  const lecture = await open<LectureStore>(LECTURE_DOMAIN, 'Teaching mode is off.', () => openLectureStore(facility))
  const course = await open(COURSE_DOMAIN, 'New topics cannot be started.', () => openCourseStore(facility, lecture))
  const activity = await open(ACTIVITY_DOMAIN, 'Daily activity is not recorded.', () => openActivity(facility, (error) => ctx.logger.warn(`[grind] could not save the daily activity: ${String(error)}`)))
  const study = await open<Study>(STUDY_DOMAIN_NAME, 'Plugin loaded inert.', () => openStudy(facility, {
    tutor: store, lecture, course, activity, running,
    stop: (sessionId) => ctx.get('agents')?.get(sessionId as never)?.cancel({ kind: 'user' }),
    forget: async (sessionId) => { await recall?.forget(sessionId); await forgetBackup(sessionId) },
    carry: async (from, to) => recall?.carry(from, to),
    onSaveError: (error) => ctx.logger.warn(`[grind] could not save the learning mode: ${String(error)}`),
  }))
  if (!study) return
  const recall: Recall | undefined = await open(RECALL_DOMAIN, 'Daily recall is off.', () => openRecall(facility, { course, topic: (id) => study.topic(id), onAnswer: () => activity?.add('answers') }))
  const reviewing = (sessionId: string): boolean => study.active(sessionId) === 'review'
  const teaching = (sessionId: string): boolean => study.active(sessionId) === 'teach'
  const coursing = (sessionId: string): boolean => study.active(sessionId) === 'course'
  const desk = new Desk()
  const efforts: AskEfforts | undefined = lecture && await new AskEfforts(ctx, lecture, models, (id) => side?.store.view(id)?.course.open).load()
  const side: CourseSide | undefined = course && {
    store: course, lectures: lecture, running, active: coursing, shelf: bookSide(ctx, course, undefined, () => models.own),
    wake: (sessionId, text, waits) => study.during(sessionId, 'course', () => wakeLecturer(ctx, sessionId, text, { midTurn: coursing(sessionId), waits, desk, efforts })),
    onAnswer: (count) => activity?.add('answers', count), title: (id) => study.topic(id)?.title, settled: (...at) => recall?.settled(...at) ?? false,
  }

  ctx.effect(() => watchTurns(ctx, study, desk))
  const server = ctx.get('webServer') as WebServerLike | undefined
  if (server) {
    ctx.effect(() => registerStudyHttp(server, study, recall, async (_workspaceId) => openRoom(ctx, 'local', await models.forCourse()), async () => {}, undefined, models))
    ctx.effect(() => registerSoundHttp(ctx, server))
    ctx.effect(() => registerHttp(server, {
      store,
      tutorRunning: running,
      prompt: (sessionId, text) => {
        const go = (): ReturnType<typeof promptSession> => promptSession(ctx, sessionId, text)
        return sessionId ? study.during(sessionId, 'review', go) : go()
      },
    }))
    if (lecture) ctx.effect(() => registerLectureHttp(ctx, server, { store: lecture, pictures, running, study, desk, efforts, course: side, onStudied: (what: any) => activity?.add(what) }))
    if (side) ctx.effect(() => registerCourseHttp(ctx, server, side))
    ctx.logger.debug(`[grind] HTTP API mounted at ${API_PREFIX}`)
  }

  const systemPrompt = ctx.get('systemPrompt') as SystemPromptLike | undefined
  if (systemPrompt) {
    ctx.effect(() => registerTutorPrompt(systemPrompt, store, reviewing))
    if (lecture) ctx.effect(() => registerLecturePrompt(systemPrompt, lecture, teaching))
    if (side) ctx.effect(() => mountCoursePrompt(systemPrompt as SystemPrompt, side))
  }

  ctx.effect(() => attachAnswerCapture(ctx, store, reviewing))

  const registry = createTutorRegistry(ctx, store, reviewing)
  if (lecture) ctx.effect(() => tools.include(createLectureRegistry(ctx, lecture, (id) => teaching(id) || coursing(id), side && courseRoute(side), pictures, efforts)))
  if (side) ctx.effect(() => tools.include(courseTools(ctx, side)))
  ctx.effect(() => {
    const disposeRegistry = tools.include(registry)
    const disposeAskGuard = tools.guard(({ name, agent }) => (name === 'ask_user_question' && agent !== undefined ? ASK_INSTEAD[study.active(String(agent.id)) ?? 'teach'] : undefined))
    return () => {
      disposeAskGuard()
      disposeRegistry()
    }
  })

  ctx.logger.debug(`[grind] host ready — domain "${store.name}", ${registry.getAll().length} tutor tools registered`)
}
