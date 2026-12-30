import { z } from 'zod';
export declare const Textbook: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    original: z.ZodString;
    author: z.ZodString;
    edition: z.ZodNullable<z.ZodString>;
    year: z.ZodNullable<z.ZodNumber>;
    language: z.ZodEnum<{
        zh: "zh";
        en: "en";
    }>;
    subject: z.ZodEnum<{
        physics: "physics";
        earth: "earth";
        math: "math";
        chem: "chem";
        bio: "bio";
        cs: "cs";
        stats: "stats";
    }>;
    level: z.ZodEnum<{
        high: "high";
        middle: "middle";
        college: "college";
        advanced: "advanced";
        unspecified: "unspecified";
    }>;
    audience: z.ZodTuple<[z.ZodString, z.ZodString], null>;
    needs: z.ZodTuple<[z.ZodString, z.ZodString], null>;
    why: z.ZodTuple<[z.ZodString, z.ZodString], null>;
    caveat: z.ZodTuple<[z.ZodString, z.ZodString], null>;
    chapters: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodString, z.ZodString], null>>;
    pages: z.ZodNullable<z.ZodNumber>;
    format: z.ZodString;
    pdfChapter: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    bytes: z.ZodNullable<z.ZodNumber>;
    url: z.ZodString;
    pdf: z.ZodNullable<z.ZodString>;
    access: z.ZodEnum<{
        unknown: "unknown";
        download: "download";
        online: "online";
        buy: "buy";
    }>;
    license: z.ZodNullable<z.ZodString>;
    evidence: z.ZodString;
    source: z.ZodString;
    checked: z.ZodISODate;
}, z.core.$strip>;
export type Title = z.infer<typeof Textbook>;
export declare const DraftBooks: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    chosen: z.ZodArray<z.ZodNumber>;
    byPage: z.ZodOptional<z.ZodBoolean>;
    range: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
}, z.core.$strip>>;
export type DraftBook = z.infer<typeof DraftBooks>[number];
export declare const Selection: z.ZodObject<{
    draft: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        chosen: z.ZodArray<z.ZodNumber>;
        byPage: z.ZodOptional<z.ZodBoolean>;
        range: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    }, z.core.$strip>>>;
    step: z.ZodEnum<{
        find: "find";
        own: "own";
        ask: "ask";
        skip: "skip";
        use: "use";
    }>;
    cards: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        original: z.ZodString;
        author: z.ZodString;
        edition: z.ZodNullable<z.ZodString>;
        year: z.ZodNullable<z.ZodNumber>;
        language: z.ZodEnum<{
            zh: "zh";
            en: "en";
        }>;
        subject: z.ZodEnum<{
            physics: "physics";
            earth: "earth";
            math: "math";
            chem: "chem";
            bio: "bio";
            cs: "cs";
            stats: "stats";
        }>;
        level: z.ZodEnum<{
            high: "high";
            middle: "middle";
            college: "college";
            advanced: "advanced";
            unspecified: "unspecified";
        }>;
        audience: z.ZodTuple<[z.ZodString, z.ZodString], null>;
        needs: z.ZodTuple<[z.ZodString, z.ZodString], null>;
        why: z.ZodTuple<[z.ZodString, z.ZodString], null>;
        caveat: z.ZodTuple<[z.ZodString, z.ZodString], null>;
        chapters: z.ZodRecord<z.ZodString, z.ZodTuple<[z.ZodString, z.ZodString], null>>;
        pages: z.ZodNullable<z.ZodNumber>;
        format: z.ZodString;
        pdfChapter: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        bytes: z.ZodNullable<z.ZodNumber>;
        url: z.ZodString;
        pdf: z.ZodNullable<z.ZodString>;
        access: z.ZodEnum<{
            unknown: "unknown";
            download: "download";
            online: "online";
            buy: "buy";
        }>;
        license: z.ZodNullable<z.ZodString>;
        evidence: z.ZodString;
        source: z.ZodString;
        checked: z.ZodISODate;
    }, z.core.$strip>>>;
    topic: z.ZodOptional<z.ZodString>;
    read: z.ZodOptional<z.ZodArray<z.ZodString>>;
    search: z.ZodOptional<z.ZodEnum<{
        done: "done";
        failed: "failed";
        pending: "pending";
        unavailable: "unavailable";
        empty: "empty";
    }>>;
    pace: z.ZodOptional<z.ZodEnum<{
        exam: "exam";
        depth: "depth";
        start: "start";
        quick: "quick";
        practice: "practice";
    }>>;
}, z.core.$strip>;
export type SelectionState = z.infer<typeof Selection>;
//# sourceMappingURL=textbook.d.ts.map