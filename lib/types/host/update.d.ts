import type { Context } from './runtime/context.js';
import type { UpdatePhase, UpdateView } from '../model/update.js';
interface Result {
    readonly application?: string;
}
interface Bundle {
    readonly name: string;
    readonly installed?: boolean;
    readonly enabled?: boolean;
    readonly source?: string;
    readonly removable?: boolean;
    readonly update?: string;
}
export interface PluginManager {
    listBundles(options: {
        readonly names: readonly string[];
    }): Promise<readonly Bundle[]>;
    updateBundle?(name: string, version: string, options: {
        readonly registry?: string;
    }): Promise<{
        readonly result: Result;
        readonly restore?: Result;
    }>;
    removeBundle(name: string): Promise<Result>;
    installBundle(spec: string, options: {
        readonly enabled?: boolean;
        readonly saveExact?: boolean;
        readonly registry?: string;
    }): Promise<Result>;
}
interface Shared {
    phase: UpdatePhase;
    latest?: string;
    askedAt?: number;
}
/** 只比正式版的三个数。 */
export declare function newer(a: string, b: string): boolean;
/** 优先问官方源。连不上再用镜像，不让尚未同步的镜像抢先决定要装哪一版。 */
declare function askLatest(): Promise<{
    version: string;
    registry: string;
}>;
export interface Updates {
    view(): Promise<UpdateView>;
    start(): Promise<UpdateView>;
}
export declare function createUpdates(manager: () => PluginManager | undefined, warn: (message: string) => void, { current, ask, state }?: {
    current?: string | undefined;
    ask?: typeof askLatest | undefined;
    state?: Shared | undefined;
}): Updates;
export declare const hostUpdates: (ctx: Context) => Updates;
export {};
//# sourceMappingURL=update.d.ts.map