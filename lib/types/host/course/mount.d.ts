/** 把课程的接口、提示词和工具接到宿主上。入口文件只管开存储、定模式。 */
import type { Context } from '../runtime/context.js';
import type { BookSide } from '../book/mount.js';
import type { WebServerLike } from '../http.js';
import type { Waits, WakeResult } from '../lecture/prompt.js';
import type { LectureStore } from '../lecture/store.js';
import type { TeachRoute } from '../lecture/tools.js';
import type { CourseStore } from './store.js';
import { createCourseRegistry } from './tools.js';
export interface CourseSide {
    readonly store: CourseStore;
    readonly lectures: LectureStore | undefined;
    readonly running: (sessionId: string) => boolean;
    /** 导师这一轮在按课程的规则做事。 */
    readonly active: (sessionId: string) => boolean;
    readonly wake: (sessionId: string, text: string, waits?: Waits) => WakeResult;
    readonly onAnswer: (count: number) => void;
    /** 小测里答错的题，后来在每天回顾里答对了没有。 */
    readonly settled?: (sessionId: string, lessonId: string, quizNo: number, index: number) => boolean;
    /** 学习者带来的教材和资料。 */
    readonly shelf: BookSide;
    /** 学习者给这门课改的名字。 */
    readonly title?: (sessionId: string) => string | undefined;
}
export declare function registerCourseHttp(ctx: Context, server: WebServerLike, side: CourseSide): () => void;
export declare const mountCoursePrompt: (systemPrompt: unknown, { store, lectures, active, settled }: CourseSide) => (() => void);
export declare const courseTools: (ctx: Context, { store, lectures, active, shelf }: CourseSide) => ReturnType<typeof createCourseRegistry>;
/** 白板工具在课程里往哪一节写。 */
export declare const courseRoute: ({ store, lectures, shelf }: Pick<CourseSide, "store" | "lectures" | "shelf">) => TeachRoute;
//# sourceMappingURL=mount.d.ts.map