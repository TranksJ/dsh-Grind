import type { Params } from './lab-kit.js';
import type { Collection } from './definitions.js';
export declare const modulus: (x: number, w: number) => number;
export declare const binary: (x: number, w: number) => string;
export declare const signed: (v: number, n: number) => number;
export declare function addWord(p: Params): {
    w: number;
    a: number;
    b: number;
    word: number;
    value: number;
    exact: number;
    overflow: boolean;
    carry: boolean;
};
export declare const bit: (n: number, i: number) => number;
export declare function adder(p: Params): {
    i: number;
    a: number;
    b: number;
    cin: number;
    half: number;
    gen: number;
    prop: number;
    value: number;
    carry: number;
    sum: number;
}[];
export declare function clockTrace(p: Params): {
    end: number;
    edges: {
        x: number;
        value: string;
    }[];
    up: number;
    down: number;
    level: (u: number) => 1 | 0;
};
export declare function sampled(p: Params, t: number): {
    d: number;
    q: string;
    edge: number | undefined;
    seen: number;
    ones: number;
};
export declare const models: Collection;
//# sourceMappingURL=digital.d.ts.map