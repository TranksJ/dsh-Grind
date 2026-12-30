import { type Params } from './lab-kit.js';
import { type Phases } from './drive-phase.js';
export declare const pairsOn: readonly [readonly [0, 1], readonly [0, 2], readonly [1, 2], readonly [1, 0], readonly [2, 0], readonly [2, 1]];
export declare const sixTime: (deg: number) => number;
export declare const sixCycle: number;
export declare const flatEMF = 6;
/** u 是从 A+ B− 窗口起点算起的电角行程。lag 正值表示桥换相比反电势滞后。 */
export declare function phaseEMF(u: number, phase: number, lag: number): number;
export declare function sixAt(p: Params, t: number): {
    u: number;
    sector: number;
    high: 0 | 1 | 2;
    low: 0 | 1 | 2;
    open: number;
    currents: Phases;
    emf: Phases;
    alpha: number;
    beta: number;
    field: number;
    rotor: number;
    lead: number;
    travel: number;
    power: number;
    torque: number;
    magnitude: number;
    volts: number;
    amps: number;
};
export declare const sixstep: import("./definitions.js").LessonLab;
//# sourceMappingURL=drive-six.d.ts.map