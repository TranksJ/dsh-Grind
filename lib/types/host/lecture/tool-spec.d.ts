/** 工具参数的两件小事：zod 定义转成宿主的格式，还原被写成字符串的那一层。讲课和课程的工具都用它。 */
import type { ValueSchemaSpec } from '../runtime/tools.js';
import { z } from 'zod';
/** zod 定义转成宿主认识的参数格式。长度之类的细节宿主格式不带，执行时再用 zod 查一遍。 */
export declare function toSpec(schema: z.ZodType): ValueSchemaSpec;
/** 这一栏在格式里写成必填，让模型每次都想一想再填。只是写给它看：真的漏了照样收，不为这个退回。 */
export declare function expected(spec: ValueSchemaSpec, ...[key, ...rest]: [string, ...string[]]): ValueSchemaSpec;
/** 有的模型会把嵌套的对象写成 JSON 字符串，先还原再检查。 */
export declare function unwrap(value: unknown): unknown;
//# sourceMappingURL=tool-spec.d.ts.map