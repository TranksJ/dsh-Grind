/** 独立版不接书店/教材目录检索；找书入口仍可保留，但不会联网搜。 */
import type { Context } from '../runtime/context.js';
import type { Title } from '../../model/book/textbook.js';
import type { Course } from '../../model/course/types.js';
type Result = {
    sources: {
        url: string;
    }[];
};
export type Search = (sessionId: string, query: string, signal: AbortSignal) => Promise<Result | undefined>;
export declare function hostSearch(_ctx: Context): Search;
export declare function searchFor(course: Course): {
    topic: string;
    subject: "physics" | "earth" | "math" | "chem" | "bio" | "cs" | "stats";
    query: string;
} | undefined;
export type Outcome = {
    status: 'done' | 'unavailable' | 'empty' | 'failed';
    books: Title[];
};
export declare function findOnline(course: Course, search: Search | undefined, signal: AbortSignal, _check?: unknown): Promise<Outcome>;
export {};
//# sourceMappingURL=search.d.ts.map