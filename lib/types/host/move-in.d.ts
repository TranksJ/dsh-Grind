import type { Context } from './runtime/context.js';
import type { Study } from './study.js';
/** 课真的删掉时，搬家时存的备份也不留。 */
export declare const forgetBackup: (sessionId: string) => Promise<void>;
export declare class MoveIn {
    #private;
    private readonly ctx;
    private readonly study;
    private readonly running;
    constructor(ctx: Context, study: Study, running: (sessionId: string) => boolean);
    start(): void;
    /** 主页列课以前先等一等，免得列出来的编号马上就换掉。 */
    settled(): Promise<void>;
}
//# sourceMappingURL=move-in.d.ts.map