import { type Params } from './lab-kit.js';
export declare function scope(p: Params, t: number): {
    ms: number;
    bias: number;
    amp: number;
    request: number;
    ib: number;
    rc: number;
    vcc: number;
    beta: number;
    cap: number;
    knee: number;
    demand: number;
    region: "edge" | "off" | "active" | "sat";
    ic: number;
    vce: number;
    ie: number;
    drop: number;
    forced: number | null;
};
export declare function scopeMoments(p: Params): import("./lab-kit.js").Moment[];
export declare const cescope: import("./definitions.js").LessonLab;
//# sourceMappingURL=benchwork-cescope.d.ts.map