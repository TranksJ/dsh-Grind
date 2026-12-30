import type { Context } from '../runtime/context.js';
import type { OfficeKind } from '../../model/book/formats.js';
export type { OfficeKind } from '../../model/book/formats.js';
/** 书架要用的两样本事。 */
export interface Office {
    readonly ready: () => boolean;
    readonly toPdf: (bytes: Uint8Array, id: string, kind: OfficeKind) => Promise<Uint8Array>;
    /** 画不画得出来。 */
    readonly draws: () => boolean;
    readonly draw: (pdf: () => Promise<Uint8Array>, id: string, pages: readonly number[], dpi: number) => Promise<ReadonlyMap<number, Uint8Array>>;
}
export declare function hostOffice(ctx: Context): Office;
//# sourceMappingURL=office.d.ts.map