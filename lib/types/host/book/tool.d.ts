/** 导师读资料的工具 `book_read`：要哪几页给哪几页的字；要看图的，再把那一页画成图给它看。只给得到学习者勾了的那几页。 */
import type { Context } from '../runtime/context.js';
import type { AgentLike as Agent } from '../runtime/tools.js';
import type { ToolDefinition } from '../runtime/tools.js';
import type { BookSide } from './mount.js';
export declare const BOOK_TOOL = "book_read";
export declare function createBookTool(ctx: Context, { books, onTable, examOf }: Pick<BookSide, 'books' | 'onTable' | 'examOf'>, isLinked: (agent: Agent | undefined) => boolean, record?: (sessionId: string, id: string) => Promise<void>): ToolDefinition;
//# sourceMappingURL=tool.d.ts.map