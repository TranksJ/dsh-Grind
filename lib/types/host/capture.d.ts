/** 入队时绑定题目，领取后在宿主刷新本步提示词之前写入学习者的回答。 */
import type { Context } from './runtime/context.js';
import type { DtutorStore } from './store.js';
/** 从 dsh-llm 的 ContentBlock[] 中抽取纯文本。 */
export declare function extractLearnerText(content: unknown): string;
/** `isActive`：会话在复习考试模式。教学模式里说的话不是在答题，不能记成回答。 */
export declare function attachAnswerCapture(ctx: Context, store: DtutorStore, isActive?: (sessionId: string) => boolean): () => void;
//# sourceMappingURL=capture.d.ts.map