import { type Params } from './lab-kit.js';
import type { Collection } from './definitions.js';
export declare function schedule(p: Params): {
    jobs: number[];
    first: number[];
    last: number[];
    bars: {
        j: number;
        start: number;
        end: number;
        cost: number;
    }[];
    switches: number;
    end: number;
    response: number;
    turnaround: number;
};
export declare function dispatch(p: Params, t: number): {
    i: number;
    begun: number;
    done: number;
    spent: number;
    policy: string;
    jobs: number[];
    first: number[];
    last: number[];
    bars: {
        j: number;
        start: number;
        end: number;
        cost: number;
    }[];
    switches: number;
    end: number;
    response: number;
    turnaround: number;
};
export declare function race(p: Params, t: number): {
    x: number;
    actions: {
        op: number;
        who: number;
    }[];
    proposed: (1 | 0)[];
    order: number[];
    local: (number | null)[];
    last: {
        op: number;
        who: number;
    } | undefined;
    lost: number;
};
export declare function reduceGraph(p: Params, t?: number): {
    cap: number[];
    hold: number[][];
    need: number[][];
    free: number[];
    done: number[];
    left: number;
    next: number;
    blocked: number;
};
export declare const operating: Collection;
//# sourceMappingURL=processor-os.d.ts.map