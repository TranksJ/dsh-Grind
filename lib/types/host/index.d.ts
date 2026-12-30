/**
 * 独立版宿主入口。
 *
 * 启动时由 `standalone.ts` 准备好本地服务（存储、工具注册、系统提示、模型循环、HTTP 服务），
 * 这里负责把课程、白板讲课、复习考试和主线复习的业务模块挂上去。
 */
import type { Context } from './runtime/context.js';
export declare const name = "grind-host";
export declare const inject: string[];
/** 独立版宿主在启动前已经把 webServer / systemPrompt 放进服务表。 */
export declare function apply(ctx: Context): Promise<void>;
//# sourceMappingURL=index.d.ts.map