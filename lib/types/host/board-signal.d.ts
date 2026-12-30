import type { Context } from './runtime/context.js';
import { z } from 'zod';
declare const stateSchema: z.ZodObject<{
    rev: z.ZodNumber;
    tutorCalls: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
type BoardSignal = z.infer<typeof stateSchema>;
export declare const boardSignal: {
    key: "dtutor";
    stateVersion: number;
    stateSchema: z.ZodObject<{
        rev: z.ZodNumber;
        tutorCalls: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    init: () => BoardSignal;
    apply(state: BoardSignal, event: any): BoardSignal;
    wire: {
        summary: boolean;
        viewSchema: z.ZodNumber;
        view: (state: BoardSignal) => number;
    };
};
export declare function mountBoardSignal(ctx: Context): void;
export {};
//# sourceMappingURL=board-signal.d.ts.map