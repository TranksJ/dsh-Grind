import type { Context } from '../runtime/context.js';
import type { AskEffortReply } from '../../model/own-model.js';
import type { OwnModels } from '../own-model.js';
import type { LectureStore } from './store.js';
/** 他讲了一遍，等导师听完。 */
export declare const RETELL = "retell";
export declare class AskEfforts {
    #private;
    private readonly ctx;
    private readonly store;
    private readonly models;
    private readonly open;
    /** `open`：这门课现在开着哪一节。 */
    constructor(ctx: Context, store: Pick<LectureStore, 'view'>, models: Pick<OwnModels, 'dir' | 'effortsOf' | 'answering'>, open?: (sessionId: string) => string | undefined);
    load(): Promise<this>;
    /** 这门课的模型有哪几档，不另选的话用哪一档。模型不分档、一时问不到，就是空的。 */
    list(board: string): Promise<AskEffortReply>;
    /** 要回答他了，换上该用的那一档。这个模型没有那一档，就用这门课原来的。`reply` 见 `TurnedSchema`。 */
    turn(board: string, effort?: string, reply?: string): Promise<void>;
    /**
     * 答完了就换回来。手还举着、答应的下半截还没讲，先不换；可他要是没等答完就去上别的一节了，也换回来，不能让那一节跟着用。
     * `preparing`：这一回是叫它去备课的。他写的答案一直没回应也不等了，不能让后面的课都跟着用回答那一档。
     */
    settle(sessionId: string, preparing?: boolean): void;
}
//# sourceMappingURL=effort.d.ts.map