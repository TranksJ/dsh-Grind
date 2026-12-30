/**
 * 模型写到一半没动静了，早点重来。
 *
 * 有时候和 DeepSeek 的连接已经断了，却谁也没说。宿主要等满 5 分钟才算断，学习者就在白板前干等 6～8 分钟。
 * 这里只管正在上的课：等了一分钟一个字都没来，就照宿主自己的说法报「超时」，它会马上重连，再要一遍。
 *
 * - 开头等久一点：DeepSeek 忙的时候要排队，重连反而排到后面去。
 * - 连着断两次就不再催，还按宿主原来的等，免得把它那几次重试的机会都用完。
 * - 别家的模型不管：有的想的时候什么都不往外发，等几分钟是正常的。
 */
import type { Context } from './runtime/context.js';
interface StreamChunk {
    readonly type: string;
    readonly reason?: {
        readonly kind: string;
        readonly failure?: {
            readonly message: string;
            readonly code: string;
        };
        readonly [key: string]: unknown;
    };
    readonly [key: string]: unknown;
}
/** 一个字还没来时，最多等多久；写起来以后，中间最多停多久。 */
export declare const FIRST_MS = 120000;
export declare const BETWEEN_MS = 60000;
export declare function hurried(source: AsyncIterable<StreamChunk>, onCut: () => void): AsyncIterable<StreamChunk>;
/** `ours`：这个对话正上着课。 */
export declare function watchStalls(ctx: Context, ours: (sessionId: string) => boolean): () => void;
export {};
//# sourceMappingURL=stall.d.ts.map