/** 一个字还没来时，最多等多久；写起来以后，中间最多停多久。 */
export const FIRST_MS = 120_000;
export const BETWEEN_MS = 60_000;
const CUTS = 2;
/** 到时间还没来，给 undefined。 */
async function within(coming, ms) {
    let timer;
    try {
        return await Promise.race([coming, new Promise((done) => { timer = setTimeout(() => { done(undefined); }, ms); })]);
    }
    finally {
        clearTimeout(timer);
    }
}
export async function* hurried(source, onCut) {
    const chunks = source[Symbol.asyncIterator]();
    let over = false;
    let wait = FIRST_MS;
    try {
        for (;;) {
            const coming = chunks.next();
            const got = await within(coming, wait);
            if (got === undefined) {
                over = true;
                // 原来那条连接要等宿主自己收，不等它；它后来说什么都不听了
                coming.catch(() => undefined);
                chunks.return?.().catch(() => undefined);
                onCut();
                yield { type: 'finish', reason: { kind: 'error', failure: { message: `no reply from the model for ${wait / 1000}s`, code: 'TIMEOUT' } } };
                return;
            }
            if (got.done) {
                over = true;
                return;
            }
            if (/-delta$/.test(got.value.type))
                wait = BETWEEN_MS;
            yield got.value;
        }
    }
    finally {
        if (!over)
            await chunks.return?.();
    }
}
/** `ours`：这个对话正上着课。 */
export function watchStalls(ctx, ours) {
    /** 每个对话连着断了几次。 */
    const cuts = new Map();
    const watched = (options) => {
        const id = options.sessionId === undefined ? '' : String(options.sessionId);
        return id && options.purpose === undefined && options.provider.startsWith('deepseek') && ours(id) ? id : undefined;
    };
    async function* counted(id, source) {
        let cut = false;
        for await (const chunk of (cuts.get(id) ?? 0) < CUTS ? hurried(source, () => { cut = true; }) : source) {
            if (cut)
                cuts.set(id, (cuts.get(id) ?? 0) + 1);
            else if (chunk.type === 'finish' && chunk.reason?.kind !== 'error')
                cuts.delete(id);
            yield chunk;
        }
    }
    return ctx.on('llm/stream', (options, next) => {
        const id = watched(options);
        return id === undefined ? next() : counted(id, next());
    });
}
//# sourceMappingURL=stall.js.map