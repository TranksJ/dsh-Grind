import type { Domain, DomainFacility } from './runtime/storage.js';
import type { ActivityDay } from '../model/study.js';
export declare const ACTIVITY_DOMAIN = "dtdays";
declare const domainDef: {
    name: string;
    version: number;
    layout: "per-record";
    invalidRecords: "backup-and-skip";
    tables: {
        days: import("./runtime/storage.js").DomainTableSpec<string, {
            v: 1;
            date: string;
            steps: number;
            answers: number;
        }>;
    };
};
export interface Past {
    readonly at: string;
    readonly what: 'steps' | 'answers';
    readonly count: number;
}
export declare class Activity {
    #private;
    private readonly domain;
    private readonly onSaveError;
    constructor(domain: Domain<typeof domainDef>, onSaveError?: (error: unknown) => void);
    close(): Promise<void>;
    add(what: 'steps' | 'answers', count?: number): void;
    /** 旧记录要删掉以前，把从它倒推出来的日子记下来：课删了，学过的日子还在。 */
    keep(past: readonly Past[]): Promise<void>;
    /** `past` 是旧记录里留下的时间：哪天听过、答过。 */
    days(past: readonly Past[]): ActivityDay[];
}
export declare function openActivity(facility: DomainFacility, onSaveError?: (error: unknown) => void): Promise<Activity>;
export {};
//# sourceMappingURL=activity.d.ts.map