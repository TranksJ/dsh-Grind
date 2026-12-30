/**
 * v2 的数据形状：`dtutor` 存储域五张表的 zod 定义，以及共用的 Evidence 形状。
 *
 * - 只依赖 zod。宿主端直接 import；界面只能 `import type`（zod 不进界面包）。
 * - 每条记录带 `v` 字段（现在都是 1），以后读的时候由代码升级；域版本永远是 1。
 * - 掌握状态不在这里：它只由 `derive.ts` 从证据算出来，从不存。
 * - 记录的键要符合 dsh-storage-json per-record 的规则 `[a-zA-Z0-9_-]+`
 *   （rc.5 asar:1902664），所以 blueprint 的键不能用架构草稿里的 `goalId:rev`。
 */
import { z } from 'zod';
/** 以覆盖完成诊断前，至少要作答几题。 */
export declare const MIN_PROBES = 5;
/** 诊断默认最多问几题（用户 2026-12-09 定）。 */
export declare const MAX_PROBES = 15;
/** 新诊断题最多可直接考查的知识点数。 */
export declare const MAX_PROBE_CONCEPTS = 2;
/** 诊断题题干上限，包含代码。 */
export declare const MAX_QUESTION_LENGTH = 600;
/** 单题回答的存储上限。 */
export declare const MAX_ANSWER_LENGTH = 4000;
/** 一张地图最多几个没归档的知识点。 */
export declare const MAX_CONCEPTS = 40;
/** per-record 布局的键规则。 */
export declare const SAFE_KEY: RegExp;
/** 知识点 id：模型起名，跨版本不变。 */
export declare const CONCEPT_ID: RegExp;
export declare const LocaleSchema: z.ZodEnum<{
    zh: "zh";
    en: "en";
}>;
export type Locale = z.infer<typeof LocaleSchema>;
/** 自述：永远标成 self-report，永远不当成「会」。 */
export declare const SelfReportSchema: z.ZodObject<{
    text: z.ZodString;
    source: z.ZodLiteral<"self-report">;
    by: z.ZodEnum<{
        tutor: "tutor";
        learner: "learner";
    }>;
    at: z.ZodString;
}, z.core.$strip>;
export type SelfReport = z.infer<typeof SelfReportSchema>;
/** 自述字段（`goal` 可记录对目标的补充，原话在 `Goal.text`）。 */
export declare const INTAKE_FIELDS: readonly ["goal", "background", "purpose", "targetLevel", "timeBudget"];
export type IntakeField = (typeof INTAKE_FIELDS)[number];
export declare const GoalSchema: z.ZodObject<{
    v: z.ZodLiteral<1>;
    id: z.ZodString;
    text: z.ZodString;
    locale: z.ZodEnum<{
        zh: "zh";
        en: "en";
    }>;
    createdAt: z.ZodString;
    intake: z.ZodObject<{
        goal: z.ZodOptional<z.ZodObject<{
            text: z.ZodString;
            source: z.ZodLiteral<"self-report">;
            by: z.ZodEnum<{
                tutor: "tutor";
                learner: "learner";
            }>;
            at: z.ZodString;
        }, z.core.$strip>>;
        background: z.ZodOptional<z.ZodObject<{
            text: z.ZodString;
            source: z.ZodLiteral<"self-report">;
            by: z.ZodEnum<{
                tutor: "tutor";
                learner: "learner";
            }>;
            at: z.ZodString;
        }, z.core.$strip>>;
        purpose: z.ZodOptional<z.ZodObject<{
            text: z.ZodString;
            source: z.ZodLiteral<"self-report">;
            by: z.ZodEnum<{
                tutor: "tutor";
                learner: "learner";
            }>;
            at: z.ZodString;
        }, z.core.$strip>>;
        targetLevel: z.ZodOptional<z.ZodObject<{
            text: z.ZodString;
            source: z.ZodLiteral<"self-report">;
            by: z.ZodEnum<{
                tutor: "tutor";
                learner: "learner";
            }>;
            at: z.ZodString;
        }, z.core.$strip>>;
        timeBudget: z.ZodOptional<z.ZodObject<{
            text: z.ZodString;
            source: z.ZodLiteral<"self-report">;
            by: z.ZodEnum<{
                tutor: "tutor";
                learner: "learner";
            }>;
            at: z.ZodString;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    diagnosisEndedByLearner: z.ZodBoolean;
    confirmedBlueprintRev: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
export type Goal = z.infer<typeof GoalSchema>;
export declare const SessionLinkSchema: z.ZodObject<{
    v: z.ZodLiteral<1>;
    sessionId: z.ZodString;
    goalId: z.ZodString;
    linkedAt: z.ZodString;
}, z.core.$strip>;
export type SessionLink = z.infer<typeof SessionLinkSchema>;
export declare const ConceptSchema: z.ZodObject<{
    id: z.ZodString;
    label: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    archived: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
export type Concept = z.infer<typeof ConceptSchema>;
export type ConceptStatus = 'shown' | 'partial' | 'gap' | 'misconception' | 'claimed' | 'unprobed';
/** `from` 是 `to` 的前置。 */
export declare const EdgeSchema: z.ZodObject<{
    from: z.ZodString;
    to: z.ZodString;
}, z.core.$strip>;
export type Edge = z.infer<typeof EdgeSchema>;
export declare const ConceptMapSchema: z.ZodObject<{
    v: z.ZodLiteral<1>;
    goalId: z.ZodString;
    rev: z.ZodNumber;
    concepts: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        summary: z.ZodOptional<z.ZodString>;
        archived: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>>;
    edges: z.ZodArray<z.ZodObject<{
        from: z.ZodString;
        to: z.ZodString;
    }, z.core.$strip>>;
    updatedAt: z.ZodString;
}, z.core.$strip>;
export type ConceptMap = z.infer<typeof ConceptMapSchema>;
export declare const PROBE_KINDS: readonly ["explain", "apply", "predict", "compare", "choice", "self-rate"];
export declare const ProbeKindSchema: z.ZodEnum<{
    explain: "explain";
    apply: "apply";
    predict: "predict";
    compare: "compare";
    choice: "choice";
    "self-rate": "self-rate";
}>;
export type ProbeKind = z.infer<typeof ProbeKindSchema>;
/** 导师能给的判断。`claimed` 不在里面：它只由程序从 self-rate 题的 solid 改记出来。 */
export declare const JUDGE_VERDICTS: readonly ["solid", "partial", "gap", "misconception", "skipped"];
export declare const VerdictSchema: z.ZodEnum<{
    partial: "partial";
    solid: "solid";
    gap: "gap";
    misconception: "misconception";
    claimed: "claimed";
    skipped: "skipped";
}>;
export type Verdict = z.infer<typeof VerdictSchema>;
/** 学习者的回答。只有插件写：从对话事件捕获（chat）或卡片作答（card）。 */
export declare const AnswerSchema: z.ZodObject<{
    text: z.ZodString;
    truncated: z.ZodOptional<z.ZodLiteral<true>>;
    via: z.ZodEnum<{
        card: "card";
        chat: "chat";
    }>;
    messageId: z.ZodOptional<z.ZodString>;
    option: z.ZodOptional<z.ZodNumber>;
    at: z.ZodString;
}, z.core.$strip>;
export type Answer = z.infer<typeof AnswerSchema>;
export declare const JudgmentSchema: z.ZodObject<{
    verdict: z.ZodEnum<{
        partial: "partial";
        solid: "solid";
        gap: "gap";
        misconception: "misconception";
        claimed: "claimed";
        skipped: "skipped";
    }>;
    reason: z.ZodString;
    misconception: z.ZodOptional<z.ZodString>;
    choiceDowngraded: z.ZodOptional<z.ZodLiteral<true>>;
    at: z.ZodString;
}, z.core.$strip>;
export type Judgment = z.infer<typeof JudgmentSchema>;
/** 写入判定和读取历史判定时，使用同一套题型上限。 */
export declare function normalizeJudgment(kind: ProbeKind, judgment: Judgment): Judgment;
export declare const ProbeSchema: z.ZodObject<{
    v: z.ZodLiteral<1>;
    id: z.ZodString;
    goalId: z.ZodString;
    seq: z.ZodNumber;
    sessionId: z.ZodString;
    conceptIds: z.ZodArray<z.ZodString>;
    kind: z.ZodEnum<{
        explain: "explain";
        apply: "apply";
        predict: "predict";
        compare: "compare";
        choice: "choice";
        "self-rate": "self-rate";
    }>;
    question: z.ZodString;
    options: z.ZodOptional<z.ZodArray<z.ZodString>>;
    intent: z.ZodString;
    askedAt: z.ZodString;
    answer: z.ZodOptional<z.ZodObject<{
        text: z.ZodString;
        truncated: z.ZodOptional<z.ZodLiteral<true>>;
        via: z.ZodEnum<{
            card: "card";
            chat: "chat";
        }>;
        messageId: z.ZodOptional<z.ZodString>;
        option: z.ZodOptional<z.ZodNumber>;
        at: z.ZodString;
    }, z.core.$strip>>;
    judgment: z.ZodOptional<z.ZodObject<{
        verdict: z.ZodEnum<{
            partial: "partial";
            solid: "solid";
            gap: "gap";
            misconception: "misconception";
            claimed: "claimed";
            skipped: "skipped";
        }>;
        reason: z.ZodString;
        misconception: z.ZodOptional<z.ZodString>;
        choiceDowngraded: z.ZodOptional<z.ZodLiteral<true>>;
        at: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type Probe = z.infer<typeof ProbeSchema>;
export declare const LessonSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    minutes: z.ZodNumber;
    conceptIds: z.ZodArray<z.ZodString>;
    goal: z.ZodString;
}, z.core.$strict>;
export declare const ModuleSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    lessons: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        minutes: z.ZodNumber;
        conceptIds: z.ZodArray<z.ZodString>;
        goal: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
/** 每一版都不可变；学习者编辑就生成新版本。 */
export declare const BlueprintSchema: z.ZodObject<{
    v: z.ZodLiteral<1>;
    goalId: z.ZodString;
    rev: z.ZodNumber;
    parentRev: z.ZodOptional<z.ZodNumber>;
    author: z.ZodEnum<{
        tutor: "tutor";
        learner: "learner";
        fallback: "fallback";
    }>;
    modules: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        lessons: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            minutes: z.ZodNumber;
            conceptIds: z.ZodArray<z.ZodString>;
            goal: z.ZodString;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    changeNote: z.ZodString;
    createdAt: z.ZodString;
}, z.core.$strip>;
export type Blueprint = z.infer<typeof BlueprintSchema>;
export declare const LearnerOpSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    op: z.ZodLiteral<"rename-module">;
    moduleId: z.ZodString;
    title: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"rename-lesson">;
    lessonId: z.ZodString;
    title: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"set-minutes">;
    lessonId: z.ZodString;
    minutes: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"move-lesson">;
    lessonId: z.ZodString;
    toModuleId: z.ZodString;
    index: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"move-module">;
    moduleId: z.ZodString;
    index: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"delete-lesson">;
    lessonId: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"delete-module">;
    moduleId: z.ZodString;
}, z.core.$strict>], "op">;
export declare const LearnerOpsSchema: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
    op: z.ZodLiteral<"rename-module">;
    moduleId: z.ZodString;
    title: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"rename-lesson">;
    lessonId: z.ZodString;
    title: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"set-minutes">;
    lessonId: z.ZodString;
    minutes: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"move-lesson">;
    lessonId: z.ZodString;
    toModuleId: z.ZodString;
    index: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"move-module">;
    moduleId: z.ZodString;
    index: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"delete-lesson">;
    lessonId: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    op: z.ZodLiteral<"delete-module">;
    moduleId: z.ZodString;
}, z.core.$strict>], "op">>;
export type LearnerOp = z.infer<typeof LearnerOpSchema>;
/** blueprints 表的键（per-record 键不允许冒号）。 */
export declare function blueprintKey(goalId: string, rev: number): string;
/**
 * 共用的证据形状。第一版只有 probe 一种来源；以后的练习（checks）也产出它，
 * `derive` 只读 Evidence，加练习时不用改状态逻辑。
 */
export interface Evidence {
    readonly source: 'probe';
    readonly id: string;
    readonly conceptIds: readonly string[];
    readonly kind: ProbeKind;
    readonly verdict: Verdict;
    /** self-rate 题：只算自述。 */
    readonly selfReport: boolean;
    readonly question: string;
    readonly answer: Answer;
    readonly reason: string;
    readonly choiceDowngraded?: true;
    /** verdict 为 misconception 时，导师写下的具体误解（M1）。 */
    readonly misconception?: string;
    readonly at: string;
}
//# sourceMappingURL=schema.d.ts.map