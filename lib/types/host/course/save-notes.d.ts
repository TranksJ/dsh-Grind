import type { Context } from '../runtime/context.js';
export type SaveProblem = 'no-workspace' | 'read-only' | 'failed';
export declare class SaveError extends Error {
    readonly code: SaveProblem;
    constructor(code: SaveProblem);
}
/** 主题是学习者随便写的，去掉文件名里不能用的字。 */
export declare function fileName(topic: string): string;
export declare function saveNotes(ctx: Context, _sessionId: string, topic: string, locale: 'zh' | 'en', text: string): Promise<string>;
//# sourceMappingURL=save-notes.d.ts.map