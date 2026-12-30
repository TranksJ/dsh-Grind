import { z } from 'zod';
const stateSchema = z.object({ rev: z.number().int() });
export const lectureSignal = {
    key: 'wblecture',
    stateVersion: 1,
    stateSchema,
    init: () => ({ rev: 0 }),
    apply: (state, event) => event.type === 'tool/result' || event.type === 'turn/end' || event.type === 'user/message' ? { rev: event.seq } : state,
    wire: { summary: false, viewSchema: z.number().int(), view: (state) => state.rev },
};
export function mountSignal(ctx) { void ctx; }
//# sourceMappingURL=signal.js.map