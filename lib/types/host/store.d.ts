import type { Domain, DomainFacility } from './runtime/storage.js';
import type { Answer, Blueprint, ConceptMap, Goal, IntakeField, Locale, Probe, SessionLink, Verdict } from '../model/schema.js';
import type { GoalView } from '../model/derive.js';
import { type Carried } from './carry.js';
import type { AskInput, CreateBlueprintInput, EditBlueprintInput, JudgeInput, MapOp, TutorBlueprintAttempt } from './store-ops.js';
export { StoreError, type AskInput, type JudgeInput, type MapOp, type StoreErrorCode } from './store-ops.js';
export declare const DTUTOR_DOMAIN_NAME = "dtutor";
export declare const DTUTOR_DOMAIN_VERSION = 1;
export declare const dtutorDomain: {
    name: string;
    version: number;
    layout: "per-record";
    invalidRecords: "backup-and-skip";
    tables: {
        goals: import("./runtime/storage.js").DomainTableSpec<string, {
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
        }>;
        session_links: import("./runtime/storage.js").DomainTableSpec<string, {
            v: 1;
            sessionId: string;
            goalId: string;
            linkedAt: string;
        }>;
        maps: import("./runtime/storage.js").DomainTableSpec<string, {
            v: 1;
            goalId: string;
            rev: number;
            concepts: {
                id: string;
                label: string;
                summary?: string | undefined;
                archived?: boolean | undefined;
            }[];
            edges: {
                from: string;
                to: string;
            }[];
            updatedAt: string;
        }>;
        probes: import("./runtime/storage.js").DomainTableSpec<string, {
            v: 1;
            id: string;
            goalId: string;
            seq: number;
            sessionId: string;
            conceptIds: string[];
            kind: "explain" | "apply" | "predict" | "compare" | "choice" | "self-rate";
            question: string;
            intent: string;
            askedAt: string;
            options?: string[] | undefined;
            answer?: {
                text: string;
                via: "card" | "chat";
                at: string;
                truncated?: true | undefined;
                messageId?: string | undefined;
                option?: number | undefined;
            } | undefined;
            judgment?: {
                verdict: "partial" | "solid" | "gap" | "misconception" | "claimed" | "skipped";
                reason: string;
                at: string;
                misconception?: string | undefined;
                choiceDowngraded?: true | undefined;
            } | undefined;
        }>;
        blueprints: import("./runtime/storage.js").DomainTableSpec<string, {
            v: 1;
            goalId: string;
            rev: number;
            author: "tutor" | "learner" | "fallback";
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
            changeNote: string;
            createdAt: string;
            parentRev?: number | undefined;
        }>;
    };
};
export type DtutorDomain = Domain<typeof dtutorDomain>;
export declare class DtutorStore {
    private readonly domain;
    private writeChain;
    /** 各会话在 diagnosing 阶段连续结束的、学习者发言后未调用 tutor_* 的回合数（仅放内存，宿主重启清零）。 */
    private readonly silentTurnCounts;
    constructor(domain: DtutorDomain);
    get name(): string;
    close(): Promise<void>;
    erase(sessionId: string): Promise<void>;
    carry(from: string, to: string): Promise<Carried>;
    private withWrite;
    getGoal(goalId: string): Goal | undefined;
    getSessionLink(sessionId: string): SessionLink | undefined;
    linkedSessionIds(): string[];
    getMap(goalId: string): ConceptMap | undefined;
    getBlueprint(goalId: string, rev: number): {
        v: 1;
        goalId: string;
        rev: number;
        author: "tutor" | "learner" | "fallback";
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
        changeNote: string;
        createdAt: string;
        parentRev?: number | undefined;
    } | undefined;
    getGoalForSession(sessionId: string): Goal | undefined;
    listProbes(goalId: string): Probe[];
    listBlueprints(goalId: string): Blueprint[];
    goalView(goalId: string): GoalView | undefined;
    goalViewForSession(sessionId: string): GoalView | undefined;
    getTutorSilentCount(sessionId: string): number;
    finishSilentTurn(sessionId: string): void;
    resetTutorSilent(sessionId: string): void;
    createGoalForSession(input: {
        readonly sessionId: string;
        readonly text: string;
        readonly locale: Locale;
        readonly intake?: Partial<Record<IntakeField, string>>;
    }): Promise<GoalView>;
    private requireMutableGoal;
    updateIntake(goalId: string, patch: Partial<Record<IntakeField, string>>, by: 'tutor' | 'learner'): Promise<{
        readonly view: GoalView;
        readonly recorded: readonly IntakeField[];
    }>;
    applyMapOps(goalId: string, expectedRev: number, ops: readonly MapOp[]): Promise<{
        readonly map: ConceptMap;
        readonly view: GoalView;
    }>;
    createProbe(goalId: string, sessionId: string, input: AskInput): Promise<{
        readonly probe: Probe;
        readonly view: GoalView;
    }>;
    recordAnswer(goalId: string, probeId: string, answer: Answer): Promise<{
        readonly probe: Probe;
        readonly view: GoalView;
    }>;
    recordAnswerForSession(sessionId: string, expectedProbeId: string, answer: Answer): Promise<{
        readonly recorded: false;
    } | {
        readonly recorded: true;
        readonly goalId: string;
        readonly probeId: string;
    }>;
    judgeProbe(goalId: string, input: JudgeInput): Promise<{
        readonly probe: Probe;
        readonly storedVerdict: Verdict;
        readonly selfRateDowngraded: boolean;
        readonly choiceDowngraded: boolean;
        readonly view: GoalView;
    }>;
    endDiagnosisByLearner(goalId: string): Promise<GoalView>;
    createBlueprint(goalId: string, input: CreateBlueprintInput | TutorBlueprintAttempt): Promise<GoalView>;
    editBlueprintByLearner(goalId: string, input: EditBlueprintInput): Promise<GoalView>;
    private writeBlueprint;
    confirmBlueprint(goalId: string, rev: number): Promise<GoalView>;
}
export declare function openDtutorStore(facility: DomainFacility): Promise<DtutorStore>;
//# sourceMappingURL=store.d.ts.map