/** 只在有课程的会话里加课程协议、讲课协议和当前进度。两份协议一直都给，免得每换一步开头就变，前面的缓存全作废。 */
import type { SystemPrompt } from '../runtime/prompt.js';
import type { Settled } from '../../model/course/guide.js';
import type { LectureView } from '../../model/lecture/types.js';
import type { LectureStore } from '../lecture/store.js';
import type { CourseStore } from './store.js';
/** 每一段都写好了，学习者也没在等：没有欠着的回应，没举着手。 */
export declare function readyFor(lecture: LectureView): boolean;
/** 正开着的那一节在白板上的进度。 */
export declare function openLecture(store: CourseStore, lectures: LectureStore | undefined, sessionId: string): LectureView | undefined;
/** 正开着的那一节都备好了（或者还没开课），程序又请导师提前备的是哪一节。 */
export declare function aheadOf(store: CourseStore, lectures: LectureStore | undefined, sessionId: string): string | undefined;
export declare function hintOf(store: CourseStore, lectures: LectureStore | undefined, sessionId: string): string;
/** 最后那道自己写的题跳过了：没有回应可等，也就没有别的事会让导师接着去出小测。返回该对它说的话。 */
export declare function quizNext(store: CourseStore, lectures: LectureStore, key: string): string | undefined;
export declare function registerCoursePrompt(systemPrompt: Pick<SystemPrompt, 'section' | 'context'>, store: CourseStore, lectures: LectureStore | undefined, isActive: (sessionId: string) => boolean, 
/** 这道题后来在每天回顾里答对了没有。 */
settled?: (sessionId: string, ...at: Parameters<Settled>) => boolean): () => void;
//# sourceMappingURL=prompt.d.ts.map