import type { Blueprint, ConceptMap, LearnerOp, Probe, ProbeKind } from '../model/schema.js';
import type { GoalView } from '../model/derive.js';
export type StoreErrorCode = 'invalid-input' | 'not-found' | 'conflict' | 'revision-conflict' | 'phase-error' | 'already-answered' | 'unanswered' | 'already-judged';
export declare class StoreError extends Error {
    readonly next?: string | undefined;
    readonly code: StoreErrorCode;
    constructor(code: StoreErrorCode, message: string, next?: string | undefined);
}
export declare function prepareDiagnosisEnd(view: GoalView): {
    v: 1;
    id: string;
    text: string;
    locale: "zh" | "en";
    createdAt: string;
    intake: {
        goal?: {
            text: string;
            source: "self-report";
            by: "tutor" | "learner";
            at: string;
        } | undefined;
        background?: {
            text: string;
            source: "self-report";
            by: "tutor" | "learner";
            at: string;
        } | undefined;
        purpose?: {
            text: string;
            source: "self-report";
            by: "tutor" | "learner";
            at: string;
        } | undefined;
        targetLevel?: {
            text: string;
            source: "self-report";
            by: "tutor" | "learner";
            at: string;
        } | undefined;
        timeBudget?: {
            text: string;
            source: "self-report";
            by: "tutor" | "learner";
            at: string;
        } | undefined;
    };
    diagnosisEndedByLearner: boolean;
    confirmedBlueprintRev?: number | undefined;
};
export interface CreateBlueprintInput {
    author: 'tutor' | 'fallback';
    basedOnRev?: number;
    changeNote: string;
    modules: Blueprint['modules'];
}
/** 在写队列里按当前视图检查工具参数，校验失败时才判断是否需要骨架。 */
export interface TutorBlueprintAttempt {
    parse(view: GoalView): CreateBlueprintInput;
    shouldFallback(): boolean;
}
export interface EditBlueprintInput {
    basedOnRev: number;
    ops: readonly LearnerOp[];
    note?: string;
}
export declare function checkBlueprintRevision(view: GoalView, rev: number, initialAllowed: boolean): void;
export declare function validateBlueprintChange(view: GoalView, input: CreateBlueprintInput | EditBlueprintInput): {
    rev: number;
    author: string;
    modules: {
        id: string;
        title: string;
        lessons: {
            id: string;
            title: string;
            minutes: number;
            conceptIds: string[];
            goal: string;
        }[];
    }[];
    warnings: import("../model/blueprint.js").Issue[];
};
export declare function prepareBlueprint(view: GoalView, input: CreateBlueprintInput | EditBlueprintInput | TutorBlueprintAttempt, now: string): Blueprint;
export type MapOp = {
    readonly op: 'add';
    readonly id: string;
    readonly label: string;
    readonly summary?: string;
} | {
    readonly op: 'rename';
    readonly id: string;
    readonly label: string;
    readonly summary?: string;
} | {
    readonly op: 'link';
    readonly from: string;
    readonly to: string;
} | {
    readonly op: 'unlink';
    readonly from: string;
    readonly to: string;
} | {
    readonly op: 'archive';
    readonly id: string;
};
export interface AskInput {
    readonly conceptIds: readonly string[];
    readonly kind: ProbeKind;
    readonly question: string;
    readonly options?: readonly string[];
    readonly intent: string;
}
export interface JudgeInput {
    readonly probeId: string;
    readonly verdict: 'solid' | 'partial' | 'gap' | 'misconception' | 'skipped';
    readonly reason: string;
    readonly misconception?: string;
}
export declare function prepareJudgment(probe: Probe, input: JudgeInput, now: string): {
    verdict: "partial" | "solid" | "gap" | "misconception" | "claimed" | "skipped";
    reason: string;
    at: string;
    misconception?: string | undefined;
    choiceDowngraded?: true | undefined;
};
/** 应用一批地图操作并校验知识点上限、悬空边与环。 */
export declare function applyMapOperations(current: ConceptMap, ops: readonly MapOp[], now: string, latest?: Blueprint): ConceptMap;
/** 校验 `tutor_ask` 写入前置条件（阶段、单未答题、题数上限、知识点与选项）。 */
export declare function validateAskAgainstView(view: GoalView, input: AskInput): void;
//# sourceMappingURL=store-ops.d.ts.map