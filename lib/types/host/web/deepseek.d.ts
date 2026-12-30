/**
 * 直连 DeepSeek 的网页搜索和网页抓取（按次计费，用本机设置里的 API Key）。
 * 接口说明：https://api-docs.deepseek.com/zh-cn/guides/search
 */
import type { Context } from '../runtime/context.js';
export type WebTrouble = 'no-key' | 'no-balance' | 'busy' | 'refused' | 'failed';
export declare class DeepSeekError extends Error {
    readonly code: WebTrouble;
    constructor(code: WebTrouble);
}
export interface Hit {
    readonly title: string;
    readonly url: string;
    readonly about: string;
    readonly text: string;
    readonly date?: string | undefined;
}
export interface DeepSeekWeb {
    ready(): Promise<boolean>;
    search(query: string, signal: AbortSignal): Promise<Hit[]>;
    read(url: string, signal: AbortSignal): Promise<{
        readonly title: string;
        readonly text: string;
    }>;
}
export declare function hostDeepSeek(_ctx: Context, send?: typeof fetch): DeepSeekWeb;
//# sourceMappingURL=deepseek.d.ts.map