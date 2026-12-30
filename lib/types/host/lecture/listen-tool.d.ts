/**
 * 导师听学习者讲的工具 `whiteboard_listen`：一句句标出哪里讲对了、哪里不对、漏了什么。
 *
 * - 学习者讲完、导师还没听完的那一会儿才有，平时看不到。
 * - 学习者说的话由程序保管，导师只能指着说，改不了；抄错了字、指了板上没有的东西就退回。连着两次不对，第三次丢掉对不上的，其余照收。
 */
import type { AgentLike as Agent } from '../runtime/tools.js';
import type { ToolDefinition } from '../runtime/tools.js';
import type { LectureStore } from './store.js';
export declare const LISTEN_TOOL = "whiteboard_listen";
export declare function createListenTool(store: LectureStore, isLinked: (agent: Agent | undefined) => boolean, boardOf: (sessionId: string) => string | undefined, next: (sessionId: string) => string): ToolDefinition;
//# sourceMappingURL=listen-tool.d.ts.map