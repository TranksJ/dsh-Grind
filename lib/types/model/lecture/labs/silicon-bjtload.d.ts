import { type Params } from './lab-kit.js';
export declare const vSat = 0.2;
export declare function npn(p: Params, t: number): {
    readonly ib: number;
    readonly rc: number;
    readonly vcc: number;
    readonly beta: number;
    readonly cap: number;
    readonly knee: number;
    readonly demand: number;
    readonly region: "edge" | "off" | "active" | "sat";
    readonly ic: number;
    readonly vce: number;
    readonly ie: number;
    readonly drop: number;
    readonly forced: number | null;
};
export declare function yLimit(p: Params): number;
export declare function npnName(region: ReturnType<typeof npn>['region'], zh: boolean): "Cutoff" | "截止" | "放大区" | "Active" | "刚到饱和边界" | "At saturation" | "饱和区" | "Saturation";
export declare const bjtload: import("./definitions.js").LessonLab;
//# sourceMappingURL=silicon-bjtload.d.ts.map