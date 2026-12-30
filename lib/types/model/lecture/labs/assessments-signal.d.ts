import { type Params } from './lab-kit.js';
import type { Collection } from './definitions.js';
export type Rect = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export declare function overlap(a: Rect, b: Rect): {
    x: number;
    y: number;
    w: number;
    h: number;
    intersection: number;
    union: number;
    iou: number;
};
export declare const iouOrder: (iou: number, cut: number) => 1 | -1 | 0;
export declare const reference: Rect;
export declare function proposals(p: Params, t: number): {
    boxes: {
        x: number;
        y: number;
        w: number;
        h: number;
    }[];
    scores: number[];
    kept: number[];
    removed: number[];
    active: number;
    pair: {
        x: number;
        y: number;
        w: number;
        h: number;
        intersection: number;
        union: number;
        iou: number;
    };
    against: number[];
    order: number[];
};
export declare const signal: (p: Params, s: number) => number;
export declare function analyze(p: Params, center: number): (hz: number) => number;
export declare const centers: number[];
export declare const bins: number[];
export declare function spectrum(p: Params): number[][];
export declare function frameSpec(p: Params, t: number): {
    ms: number;
    span: number;
    delta: number;
    a: number;
    b: number;
    midpoint: number;
    at: (hz: number) => number;
};
export declare const signals: Collection;
//# sourceMappingURL=assessments-signal.d.ts.map