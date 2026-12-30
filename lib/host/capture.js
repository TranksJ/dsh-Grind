import { MAX_ANSWER_LENGTH } from '../model/schema.js';
/** 从 dsh-llm 的 ContentBlock[] 中抽取纯文本。 */
export function extractLearnerText(content) {
    if (!Array.isArray(content))
        return '';
    const parts = [];
    for (const block of content) {
        if (block !== null &&
            typeof block === 'object' &&
            block.type === 'text' &&
            typeof block.text === 'string') {
            const piece = block.text.trim();
            if (piece.length > 0)
                parts.push(piece);
        }
    }
    return parts.join('\n').trim();
}
/** `isActive`：会话在复习考试模式。教学模式里说的话不是在答题，不能记成回答。 */
export function attachAnswerCapture(ctx, store, isActive = () => true) {
    const inbox = new Map();
    const awaitingTurnEnd = new Set();
    const events = ctx.on('session/event', (session, event) => {
        const id = String(session.id);
        switch (event.type) {
            case 'agent/inbox/spliced': {
                const users = event.data.inserted.filter((message) => message.source.kind === 'user');
                if (!users.length)
                    break;
                const view = isActive(id) ? store.goalViewForSession(id) : undefined;
                const pendingId = view?.phase === 'diagnosing' ? view.pendingProbe?.id ?? null : null;
                const entries = inbox.get(id) ?? new Map();
                // An edit or queue-to-steer move can reinsert the same message ID.
                for (const message of users) {
                    if (!entries.has(message.id))
                        entries.set(message.id, pendingId);
                }
                inbox.set(id, entries);
                break;
            }
            case 'user/message':
                if (event.data.source.kind === 'user' && isActive(id) && store.goalViewForSession(id)?.phase === 'diagnosing') {
                    awaitingTurnEnd.add(id);
                }
                break;
            case 'tool/call':
                if (event.data.name.startsWith('tutor_')) {
                    store.resetTutorSilent(id);
                    awaitingTurnEnd.delete(id);
                }
                break;
            case 'turn/end':
                if (awaitingTurnEnd.delete(id) && ['completed', 'max-tokens'].includes(event.data.reason.kind)) {
                    store.finishSilentTurn(id);
                }
                break;
        }
    });
    const discarded = ctx.on('agent/inbox/discarded', ({ agent, message }) => {
        // rc.5 removes and reinserts a steered message synchronously with its original ID.
        const entries = inbox.get(String(agent.id));
        if (!entries)
            return;
        queueMicrotask(() => {
            const stillQueued = [...(agent.inbox?.nextTurn ?? []), ...(agent.inbox?.nextStep ?? [])].some(m => m.id === message.id);
            if (!stillQueued)
                entries.delete(message.id);
        });
    });
    const capture = ctx.on('agent/pre-step', async (payload, next) => {
        const id = String(payload.agent.id);
        const entries = inbox.get(id);
        try {
            const decision = await next();
            if (decision.kind !== 'enter' || !entries)
                return decision;
            for (const message of decision.messages) {
                const probeId = entries.get(message.id);
                if (message.source.kind !== 'user' || !probeId)
                    continue;
                const text = extractLearnerText(message.content);
                if (text) {
                    await store.recordAnswerForSession(id, probeId, {
                        text: text.slice(0, MAX_ANSWER_LENGTH),
                        ...(text.length > MAX_ANSWER_LENGTH ? { truncated: true } : {}),
                        via: 'chat', messageId: message.id, at: new Date().toISOString(),
                    });
                }
            }
            return decision;
        }
        finally {
            for (const message of payload.messages)
                entries?.delete(message.id);
        }
    });
    const closed = ctx.on('session/disposed', session => {
        const id = String(session.id);
        inbox.delete(id);
        awaitingTurnEnd.delete(id);
        store.resetTutorSilent(id);
    });
    return () => { events(); discarded(); capture(); closed(); };
}
//# sourceMappingURL=capture.js.map