import { type Params } from './lab-kit.js';
declare function region(u: number, d: number): "off" | "saturation" | "linear";
export declare function regionName(r: ReturnType<typeof region>, zh: boolean): "截止" | "饱和区" | "Saturation" | "Off" | "线性区" | "Linear";
export declare function tripPoint(p: Params): number;
export declare function transfer(p: Params, vin: number): number;
export declare function inverter(p: Params, t: number): {
    readonly v: number;
    readonly vin: number;
    readonly vsg: number;
    readonly vm: number;
    readonly output: number;
    readonly current: number;
    readonly nmos: "off" | "linear" | "saturation";
    readonly pmos: "off" | "linear" | "saturation";
    readonly logic: "0" | "1" | "trip";
};
export declare const cmosgate: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=devices-cmos.d.ts.map