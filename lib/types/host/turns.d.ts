/** 盯着每个对话的每一轮：是课里的事，还是学习者自己的别的事；一轮结束，切换才对导师生效。 */
import type { Context } from './runtime/context.js';
import { type Desk } from './lecture/desk.js';
import type { Study } from './study.js';
export { watchStalls } from './stall.js';
export declare function watchTurns(ctx: Context, study: Pick<Study, 'turnEnded' | 'turnIsOurs'>, desk?: Desk): () => void;
//# sourceMappingURL=turns.d.ts.map