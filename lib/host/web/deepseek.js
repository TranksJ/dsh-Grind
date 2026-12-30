import { apiKey, deepseekBase } from '../runtime/config.js';
import { z } from 'zod';
export class DeepSeekError extends Error {
    code;
    constructor(code) {
        super(code);
        this.code = code;
    }
}
const PATIENCE = 30_000;
const MOST_BYTES = 12 * 1024 * 1024;
const COUNT = 10;
const Found = z.object({ results: z.array(z.object({
        title: z.string(), url: z.string(), snippet: z.string().catch(''), summary: z.string().catch(''), content: z.string().catch(''), date: z.string().nullable().catch(null),
    })) });
const Read = z.object({ title: z.string().catch(''), content: z.string() });
const troubleOf = (status) => status === 401 ? 'no-key' : status === 402 ? 'no-balance' : status === 429 || status === 503 ? 'busy' : status === 400 || status === 403 || status === 404 ? 'refused' : 'failed';
export function hostDeepSeek(_ctx, send = fetch) {
    async function ask(path, body, shape, outer) {
        const key = await apiKey();
        if (!key)
            throw new DeepSeekError('no-key');
        const signal = AbortSignal.any([outer, AbortSignal.timeout(PATIENCE)]);
        let response;
        try {
            response = await send(`${deepseekBase()}/v1/tools/${path}`, {
                method: 'POST', redirect: 'error', body: JSON.stringify(body), signal,
                headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'grind' },
            });
        }
        catch {
            throw new DeepSeekError('failed');
        }
        if (!response.ok) {
            await response.body?.cancel().catch(() => undefined);
            throw new DeepSeekError(troubleOf(response.status));
        }
        try {
            const raw = await response.text();
            if (raw.length > MOST_BYTES)
                throw new Error('too large');
            return shape.parse(JSON.parse(raw));
        }
        catch {
            throw new DeepSeekError('failed');
        }
    }
    return {
        async ready() {
            return (await apiKey()) !== undefined;
        },
        async search(query, signal) {
            const { results } = await ask('search', { type: 'text', query, count: COUNT, need_content: true }, Found, signal);
            return results.flatMap(({ title, url, snippet, summary, content, date }) => /^https?:\/\//i.test(url) ? [{ title: title.trim() || url, url, about: (snippet || summary).trim(), text: content, ...(date ? { date } : {}) }] : []);
        },
        async read(url, signal) {
            const { title, content } = await ask('fetch', { url }, Read, signal);
            return { title: title.trim(), text: content };
        },
    };
}
//# sourceMappingURL=deepseek.js.map