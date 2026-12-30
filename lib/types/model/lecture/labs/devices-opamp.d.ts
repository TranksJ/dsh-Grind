import { type Params } from './lab-kit.js';
export declare function nonInverting(p: Params, vin: number): {
    vin: number;
    rf: number;
    rg: number;
    limit: number;
    gain: number;
    knee: number;
    linear: number;
    output: number;
    minus: number;
    error: number;
    current: number;
    clipped: boolean;
    edge: boolean;
};
export declare const amplifier: (p: Params, t: number) => {
    vin: number;
    rf: number;
    rg: number;
    limit: number;
    gain: number;
    knee: number;
    linear: number;
    output: number;
    minus: number;
    error: number;
    current: number;
    clipped: boolean;
    edge: boolean;
};
export declare function ampRegion(a: ReturnType<typeof amplifier>, zh: boolean): "线性区" | "Linear" | "刚到限值" | "At the limit" | "上限幅" | "Upper clip" | "下限幅" | "Lower clip";
export declare const opamp: import("./definitions.js").LessonLab;
//# sourceMappingURL=devices-opamp.d.ts.map