import { type Params } from './lab-kit.js';
import type { Collection } from './definitions.js';
export declare function cosine(a: readonly number[], b: readonly number[]): number | null;
export declare const readers: readonly [readonly [1, 1, 1, 1, 0, 0], readonly [1, 1, 1, 0, 1, 0], readonly [0, 0, 0, 1, 1, 1]];
export declare function feed(p: Params, t: number): {
    rows: {
        chosen: number;
        u: number;
        hit: boolean;
        b: number;
        c: number;
    }[];
    n: number;
    b: number;
    c: number;
    shown: number;
    clicks: number;
    clicked: number;
};
export declare const totals: readonly [readonly [3, 1, 0], readonly [2, 2, 1], readonly [0, 1, 4]];
export declare function pairLanguage(p: Params, t: number): {
    r: number;
    c: number;
    row: readonly [3, 1, 0] | readonly [2, 2, 1] | readonly [0, 1, 4];
    sum: number;
    ps: number[];
    a: (0 | 1 | 2 | 3 | 4)[];
    b: (0 | 1 | 2 | 3 | 4)[];
    parts: number[];
    partial: number;
    count: 0 | 1 | 2 | 3 | 4;
    conditional: number;
    sim: number;
    size: number;
};
export declare const models: Collection;
//# sourceMappingURL=assessments.d.ts.map