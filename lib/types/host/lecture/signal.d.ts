/** 对话有动静时推一个数字给界面，界面据此重新读白板，不用一直轮询。 */
import type { Context } from '../runtime/context.js';
import { z } from 'zod';
declare const stateSchema: z.ZodObject<{
    rev: z.ZodNumber;
}, z.core.$strip>;
type Signal = z.infer<typeof stateSchema>;
export declare const lectureSignal: {
    key: "wblecture";
    stateVersion: number;
    stateSchema: z.ZodObject<{
        rev: z.ZodNumber;
    }, z.core.$strip>;
    init: () => Signal;
    apply: (state: Signal, event: any) => Signal;
    wire: {
        summary: boolean;
        viewSchema: z.ZodNumber;
        view: (state: Signal) => number;
    };
};
export declare function mountSignal(ctx: Context): void;
export {};
//# sourceMappingURL=signal.d.ts.map