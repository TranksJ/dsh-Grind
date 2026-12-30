import type { Context } from './runtime/context.js';
import type { Effort, ModelChoice, ModelChoices, OwnModel, ModelPick } from '../model/own-model.js';
export declare class ModelGoneError extends Error {
    constructor();
}
/** 等一会儿。没等到、出了错，就用 `instead`。 */
export declare const soon: <T>(work: Promise<T>, instead: T) => Promise<T>;
export declare class OwnModels {
    #private;
    private readonly ctx;
    readonly dir: string;
    constructor(ctx: Context, dir?: string);
    open(): Promise<this>;
    get own(): OwnModel | null;
    /** 新开一门课用哪个。没选过就没有，跟着 DSH。 */
    forCourse(): Promise<ModelPick | undefined>;
    /** 这门课用的就是单独选的那个模型：平时回答用哪一档。没另选、用的是别的模型，就没有。 */
    answering({ provider, model }: ModelPick): string | undefined;
    /** `null` 是改回跟着 DSH。 */
    pick(next: ModelChoice | null): Promise<void>;
    choices(): Promise<ModelChoices>;
    /** 这个模型有哪几档推理等级，没选时用哪一档。 */
    effortsOf({ provider, model }: ModelPick): Promise<{
        readonly efforts: readonly Effort[];
        readonly usual?: string | undefined;
    }>;
}
//# sourceMappingURL=own-model.d.ts.map