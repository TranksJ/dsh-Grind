/**
 * 一门课里导师的三个工具：出摸底选择题 `course_ask`、排课 `course_plan`、出小测 `course_quiz`。讲课用白板那边的 `whiteboard_teach`。
 * 带了往年卷子的课多一个：把题按考点分开 `course_topics`。复习的课也多一个：看看忘了多少 `course_gauge`。
 *
 * - 只给正在上课程的会话。没有「替学习者确认路线」的工具。
 * - 每次返回都带上 `next`，导师照着做就行。
 */
import type { Context } from '../runtime/context.js';
import type { AgentLike as Agent } from '../runtime/tools.js';
import type { ToolDefinition, ToolRegistry } from '../runtime/tools.js';
import type { Books } from '../book/shelf.js';
import type { CourseStore } from './store.js';
export declare function createCourseTools(store: CourseStore, isLinked: (agent: Agent | undefined) => boolean, hintOf: (sessionId: string) => string, books?: Books): ToolDefinition[];
/** 按会话开放工具，做法和白板那边一样。 */
export declare function createCourseRegistry(ctx: Context, store: CourseStore, isActive: (sessionId: string) => boolean, hintOf: (sessionId: string) => string, bookTool?: (isLinked: (agent: Agent | undefined) => boolean) => ToolDefinition, books?: Books): Pick<ToolRegistry, 'get' | 'getAll'>;
//# sourceMappingURL=tools.d.ts.map