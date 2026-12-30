import { z } from 'zod';
const stateSchema = z.object({ rev: z.number().int(), tutorCalls: z.array(z.string()) });
export const boardSignal = {
    key: 'dtutor',
    stateVersion: 1,
    stateSchema,
    init: () => ({ rev: 0, tutorCalls: [] }),
    apply(state, event) {
        // rc.5 identifies a tool/result only by call ID. Keep names off the wire.
        if (event.type === 'tool/call' && event.data.name.startsWith('tutor_')) {
            return { ...state, tutorCalls: [...state.tutorCalls, event.data.callId] };
        }
        if (event.type === 'tool/result') {
            const id = event.data.message.source.callId;
            if (state.tutorCalls.includes(id)) {
                return { rev: event.seq, tutorCalls: state.tutorCalls.filter(call => call !== id) };
            }
        }
        if (event.type === 'user/message' && event.data.source.kind === 'user') {
            return { ...state, rev: event.seq };
        }
        if (event.type === 'turn/end')
            return { rev: event.seq, tutorCalls: [] };
        return state;
    },
    wire: {
        summary: false,
        viewSchema: z.number().int(),
        view: (state) => state.rev,
    },
};
export function mountBoardSignal(ctx) { void ctx; }
//# sourceMappingURL=board-signal.js.map