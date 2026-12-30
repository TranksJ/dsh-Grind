import type { Params } from './lab-kit.js';
import type { Collection } from './definitions.js';
export declare const truth: (v: boolean, z: boolean) => "F" | "T" | "真" | "假";
export declare function connectives(p: Params, t: number): {
    now: number;
    rows: {
        a: boolean;
        b: boolean;
        left: boolean;
        right: boolean;
        different: boolean;
    }[];
    row: {
        a: boolean;
        b: boolean;
        left: boolean;
        right: boolean;
        different: boolean;
    };
    diff: number;
};
export declare function premiseCheck(p: Params, t: number): {
    stage: number;
    missing: number;
    rows: {
        a: boolean;
        b: boolean;
        c: boolean;
        ok: boolean;
        counter: boolean;
    }[];
    against: number;
    for: number;
    remaining: number;
    forced: boolean;
    example: {
        a: boolean;
        b: boolean;
        c: boolean;
        ok: boolean;
        counter: boolean;
    } | undefined;
};
export declare const forms: readonly [readonly ["肯定前件", "Modus ponens"], readonly ["否定后件", "Modus tollens"], readonly ["肯定后件", "Affirming the consequent"], readonly ["否定前件", "Denying the antecedent"]];
export declare function infer(p: Params, t: number): {
    form: number;
    stage: number;
    cases: {
        a: boolean;
        b: boolean;
        rule: boolean;
        extra: boolean;
        claim: boolean;
        live: boolean;
        counter: boolean;
    }[];
    possible: {
        a: boolean;
        b: boolean;
        rule: boolean;
        extra: boolean;
        claim: boolean;
        live: boolean;
        counter: boolean;
    }[];
    mode: readonly ["肯定前件", "Modus ponens"] | readonly ["否定后件", "Modus tollens"] | readonly ["肯定后件", "Affirming the consequent"] | readonly ["否定前件", "Denying the antecedent"];
    exception: {
        a: boolean;
        b: boolean;
        rule: boolean;
        extra: boolean;
        claim: boolean;
        live: boolean;
        counter: boolean;
    } | undefined;
    valid: boolean | undefined;
};
export declare function outcome(p: Params, t: number, z: boolean): "还没查完" | "Checking" | "推理有效" | "Valid" | "有反例" | "Counterexample";
export declare const models: Collection;
//# sourceMappingURL=logic.d.ts.map