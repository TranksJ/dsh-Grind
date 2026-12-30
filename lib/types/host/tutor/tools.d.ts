/**
 * 6 个导师工具（全部 `tutor_` 前缀）：
 *   `tutor_state`、`tutor_intake`、`tutor_map`、`tutor_ask`、`tutor_judge`、`tutor_blueprint`。
 *
 * - 参数全部由 zod 定义，通过 `toolSpec()` 投影到宿主 DSL，执行前再次用 zod 校验。
 * - 不是已绑定学习目标的会话调用一律拒绝。
 * - 不提供任何「确认」或直接写掌握状态的工具。
 */
import type { Context } from '../runtime/context.js';
import type { ToolRegistry, ValueSchemaSpec } from '../runtime/tools.js';
import { z } from 'zod';
import type { DtutorStore } from '../store.js';
/** 把 zod schema 投影成 dsh-tools 的 ValueSchemaSpec；语义约束仍由 zod 校验。 */
export declare function toolSpec(schema: z.ZodType): ValueSchemaSpec;
/**
 * 六个工具一起开放。与宿主 AgentToolRegistry 一样，按 Agent 对象独立授权，
 * 无作用域的目录列出全部定义，执行时仍须检查实际调用的 Agent。
 */
export declare function createTutorRegistry(ctx: Context, store: DtutorStore, isActive?: (sessionId: string) => boolean): Pick<ToolRegistry, 'get' | 'getAll'>;
//# sourceMappingURL=tools.d.ts.map