import type { Element } from '../../model/lecture/elements.js';
import type { LectureView, Step } from '../../model/lecture/types.js';
import type { PlanLesson } from '../../model/course/types.js';
export declare const PHYSICS = "";
/** 只说明当前题目能用的实验。参数、时刻和讲课工具用的是同一份表。 */
export declare function modelLine(name: string): string;
/** 课程名只消歧。点选与插话都用原上下文，不把学生原文拼进提示。 */
export declare function directDemos(view?: LectureView, lesson?: PlanLesson, course?: string): {
    title: string | undefined;
    segment: string | undefined;
    names: string[];
    active: string[];
};
/** 所有入口共用，限完整参数行（包括行间换行），不截断任何一行。 */
export declare function demoSettings(names: readonly string[]): Map<string, string>;
export declare function experimentsFor(view?: LectureView, lesson?: PlanLesson, course?: string): string;
export declare function demoInstructions(selected: ReadonlyMap<string, string>): string;
/** 给正在备课的导师逐步回报计算结果，跟学生插话时的当前板面分开。 */
export declare function measurements(steps: readonly Step[], onBoard?: ReadonlyMap<string, Element>): string[];
/** 这一段的实验从头到尾停在原地，话里却没说为什么：给导师一句提醒。有一步动起来就不提。 */
export declare function motionless(steps: readonly Step[], onBoard?: ReadonlyMap<string, Element>): string | undefined;
//# sourceMappingURL=physics.d.ts.map