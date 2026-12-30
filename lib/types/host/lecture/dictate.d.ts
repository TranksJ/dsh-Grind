import type { Context } from '../runtime/context.js';
import type { WebServerLike } from '../http.js';
import { guarded } from '../trust-fence.js';
import type { Keys } from './speech.js';
export declare const HEAR_PREFIX = "/diagnostic-tutor/hear";
export declare const MAX_AUDIO: number;
/** `local`：就在这台电脑上转。`cloud`：发给 DeepSeek 转，要花钱。 */
export type HearWay = 'local' | 'cloud';
/** 一条路都没有时，差的是什么：没有账号，或者选了本机、但模型还没准备好。 */
export type HearLack = 'no-account' | 'unprepared';
export type HearProblem = 'no-account' | 'no-balance' | 'busy' | 'bad-audio' | 'failed';
export declare class HearError extends Error {
    readonly code: HearProblem;
    constructor(code: HearProblem);
}
/** 宿主的语音转字服务里，这里用得到的那一小块。它是选装的，可能没有。 */
interface Provider {
    readonly id: string;
    readonly location: 'host-local' | 'cloud';
    readonly languages: readonly string[];
    readonly preparation: {
        readonly phase: string;
    };
}
export interface SpeechToText {
    snapshot(): {
        readonly providers: readonly Provider[];
        readonly selection: {
            readonly mode: 'auto' | 'explicit';
            readonly providerId: string;
        };
    };
    resolve(request: {
        readonly audio: Uint8Array;
        readonly providerId: string;
        readonly language: string;
    }): unknown;
    transcribe(spec: unknown, signal: AbortSignal): Promise<{
        readonly text: string;
    }>;
}
export declare class Dictation {
    #private;
    private readonly keys;
    private readonly service;
    private readonly send;
    constructor(keys: Keys, service: () => SpeechToText | undefined, send?: typeof fetch);
    /** 现在能走哪几条路，最合适的排前面。 */
    ways(): Promise<{
        readonly ways: readonly HearWay[];
        readonly lack?: HearLack;
    }>;
    /** 转一段。界面说了走哪条路，就只走那一条。 */
    text(audio: Buffer, way: HearWay, language: string): Promise<string>;
}
/** 只收界面录出来的那一种：16 千赫、单声道、16 位的 WAV，不超过两分钟。 */
export declare function isSpeechWav(wav: Buffer): boolean;
export declare function createHearHandler(dictation: Dictation): ReturnType<typeof guarded>;
export declare const registerHearHttp: (ctx: Context, server: WebServerLike) => (() => void);
export {};
//# sourceMappingURL=dictate.d.ts.map