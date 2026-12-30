import type { Collection } from './definitions.js';
import { type Page } from './step-film.js';
import type { Params } from './lab-kit.js';
export declare const vertices: string[];
export declare const namePath: (ids: number[]) => string;
export declare function edges(p: Params): {
    u: 0 | 1 | 2;
    v: 1 | 2 | 3;
    key: string;
    weight: number;
    id: number;
}[];
type Edge = ReturnType<typeof edges>[number];
export declare function shortest(graph: Edge[], directed: boolean): {
    cost: number;
    path: number[];
    ids: number[];
};
type DPage = Page & {
    dist: number[];
    done: number[];
    edge: number;
    changed: boolean;
    missed: boolean;
    parent: number[];
    finish: boolean;
};
export declare function dijkstraSteps(p: Params): DPage[];
export declare const dijkstraFilm: {
    at: (p: Params, t: number) => {
        now: DPage;
        next: DPage;
        i: number;
        end: number;
        f: number;
    };
    clock: {
        duration: (p: Params) => number;
        marks: (p: Params) => import("./lab-kit.js").Moment[];
        frame: (p: Params, t: number, zh: boolean) => string;
        note: (p: Params, t: number, zh: boolean) => string;
        feedback: (p: Params, t: number, zh: boolean) => string;
    };
};
type TreePage = Page & {
    picked: number[];
    used: number[];
    edge: number;
    rejected: boolean;
    cost: number;
    finish: boolean;
};
export declare function spanning(p: Params): TreePage[];
export declare const treeRoad: {
    at: (p: Params, t: number) => {
        now: TreePage;
        next: TreePage;
        i: number;
        end: number;
        f: number;
    };
    clock: {
        duration: (p: Params) => number;
        marks: (p: Params) => import("./lab-kit.js").Moment[];
        frame: (p: Params, t: number, zh: boolean) => string;
        note: (p: Params, t: number, zh: boolean) => string;
        feedback: (p: Params, t: number, zh: boolean) => string;
    };
};
export declare const graphModels: Collection;
export {};
//# sourceMappingURL=program-graph.d.ts.map