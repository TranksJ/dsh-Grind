/**
 * 独立版的文档能力：
 * - 把 PDF 的指定页画成 PNG（pdf.js + @napi-rs/canvas），给书架、白板、扫描页认字用；
 * - Word、PPT 不做本地转换，提示学习者另存为 PDF（如果宿主提供了 officeKit 仍可兼容）。
 */
import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';
const TIMEOUT_MS = 90_000;
const LIMITS = { maxPixels: 8_000_000, maxDimension: 4096, maxBytes: 32 * 1024 * 1024 };
const source = (id, size, read) => ({ key: `grind-book:${id}`, version: id, bytes: size, read: async () => ({ bytes: await read(), version: id }) });
let pdfjsLoading;
/** 延迟加载 pdf.js，并先给它 Node 里没有的浏览器画布类型。 */
function loadPdfjs() {
    if (pdfjsLoading)
        return pdfjsLoading;
    pdfjsLoading = (async () => {
        const scope = globalThis;
        scope.DOMMatrix ??= DOMMatrix;
        scope.ImageData ??= ImageData;
        scope.Path2D ??= Path2D;
        return await import('pdfjs-dist/legacy/build/pdf.mjs');
    })();
    return pdfjsLoading;
}
class NodeCanvasFactory {
    create(width, height) {
        const canvas = createCanvas(width, height);
        return { canvas, context: canvas.getContext('2d') };
    }
    reset(target, width, height) {
        const canvas = target.canvas;
        canvas.width = width;
        canvas.height = height;
    }
    destroy(target) {
        void target;
    }
}
/** 把 PDF 里指定的几页画成 PNG。 */
async function renderPdfPages(pdf, pages, dpi) {
    const out = new Map();
    const pdfjs = await loadPdfjs();
    const task = pdfjs.getDocument({
        data: new Uint8Array(pdf),
        verbosity: pdfjs.VerbosityLevel.ERRORS,
        useSystemFonts: true,
        CanvasFactory: NodeCanvasFactory,
        disableFontFace: true,
    });
    const doc = await task.promise;
    try {
        const scale = Math.max(0.5, dpi / 72);
        for (const no of pages) {
            if (!Number.isInteger(no) || no < 1 || no > doc.numPages)
                continue;
            const page = await doc.getPage(no);
            const viewport = page.getViewport({ scale });
            const width = Math.max(1, Math.ceil(viewport.width));
            const height = Math.max(1, Math.ceil(viewport.height));
            const canvas = createCanvas(width, height);
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            await page.render({ canvas: canvas, canvasContext: ctx, viewport }).promise;
            out.set(no, new Uint8Array(canvas.toBuffer('image/png')));
            page.cleanup();
        }
    }
    finally {
        await task.destroy().catch(() => undefined);
    }
    return out;
}
export function hostOffice(ctx) {
    const kit = () => { const get = ctx.get; return (get.call(ctx, 'officeKit') ?? get.call(ctx, 'officeToPdf')); };
    return {
        ready: () => kit() !== undefined,
        draws: () => kit()?.renderImages !== undefined || true,
        toPdf: async (bytes, id, extension) => {
            const tool = kit();
            if (!tool)
                throw new Error('unavailable');
            return (await tool.convert({ extension, priority: 'foreground', source: source(id, bytes.length, async () => new Uint8Array(bytes)) }, AbortSignal.timeout(TIMEOUT_MS))).pdf;
        },
        draw: async (pdf, id, pages, dpi) => {
            const tool = kit();
            if (tool?.renderImages) {
                const bytes = await pdf();
                const { images } = await tool.renderImages({ extension: 'pdf', source: source(id, bytes.length, async () => new Uint8Array(bytes)), pages, dpi, maxImages: pages.length, ...LIMITS }, AbortSignal.timeout(TIMEOUT_MS)).catch((error) => {
                    const { code, name } = error;
                    ctx.logger.warn(`[grind] could not draw ${pages.length} page(s) of a ${bytes.length}-byte PDF: ${typeof code === 'string' ? code : name ?? 'unknown'}`);
                    throw error;
                });
                return new Map(images.map(({ page, png }, i) => [page ?? pages[i], png]));
            }
            const bytes = await pdf();
            try {
                return await renderPdfPages(bytes, pages, dpi);
            }
            catch (error) {
                ctx.logger.warn(`[grind] could not render PDF pages: ${error instanceof Error ? error.message : String(error)}`);
                return new Map();
            }
        },
    };
}
//# sourceMappingURL=office.js.map