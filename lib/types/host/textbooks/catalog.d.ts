/** 先按主题找，接着看基础、时间和用途。学生写的原话到这里为止。 */
import type { SelectionState, Title } from '../../model/book/textbook.js';
import type { Course } from '../../model/course/types.js';
export declare const catalog: {
    id: string;
    title: string;
    original: string;
    author: string;
    edition: string | null;
    year: number | null;
    language: "zh" | "en";
    subject: "physics" | "earth" | "math" | "chem" | "bio" | "cs" | "stats";
    level: "high" | "middle" | "college" | "advanced" | "unspecified";
    audience: [string, string];
    needs: [string, string];
    why: [string, string];
    caveat: [string, string];
    chapters: Record<string, [string, string]>;
    pages: number | null;
    format: string;
    bytes: number | null;
    url: string;
    pdf: string | null;
    access: "unknown" | "download" | "online" | "buy";
    license: string | null;
    evidence: string;
    source: string;
    checked: string;
    pdfChapter?: string | number | undefined;
}[];
export declare const chapterCard: (book: Title, topic: string | undefined) => Title;
/** 量子力学包含力学；先保留完整的名字。多个独立主题时取后面点明的小节。 */
export declare function topicOf(text: string): string | undefined;
export declare function wantsBooks(course: Course): boolean;
export declare function profile(course: Course): {
    level: "high" | "middle" | "college" | "advanced";
    pace: "exam" | "depth" | "start" | "quick" | "practice";
    language: import("../../model/lecture/types.js").Locale;
    first: boolean;
};
export declare function recommend(course: Course, topic?: string | undefined): SelectionState;
//# sourceMappingURL=catalog.d.ts.map