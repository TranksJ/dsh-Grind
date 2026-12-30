import { type Params } from './lab-kit.js';
export declare const oxide = 0.2, mobility = 500;
export declare function probeMos(p: Params, t: number): {
    readonly gate: number;
    readonly threshold: number;
    readonly ratio: number;
    readonly drain: number;
    readonly over: number;
    readonly probe: number;
    readonly factor: number;
    readonly current: number;
    readonly state: "off" | "linear" | "knee" | "saturation";
    readonly local: number;
    readonly right: number;
    readonly potential: number | null;
    readonly extra: number | null;
    readonly charge: (x: number) => number;
    readonly I: (u: number) => number;
};
export declare function modeName(s: ReturnType<typeof probeMos>['state'], zh: boolean): "Cutoff" | "截止" | "饱和区" | "Saturation" | "线性区" | "Linear" | "Pinch-off" | "刚好夹断";
export declare const mostube: import("./definitions.js").LessonLab;
//# sourceMappingURL=silicon-mostube.d.ts.map