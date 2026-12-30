/** 工具注册与参数 schema：按 DSH 工具定义的最小兼容面实现，供模型循环调用。 */
export type JsonVal = string | number | boolean | null | JsonVal[] | { [key: string]: JsonVal }

export interface ValueSchemaSpec {
  type?: 'string' | 'number' | 'integer' | 'boolean' | 'null' | 'array' | 'object' | 'json'
  enum?: readonly unknown[]
  const?: unknown
  items?: ValueSchemaSpec
  properties?: ParameterSchemaSpec
  additionalProperties?: boolean
  oneOf?: readonly ValueSchemaSpec[]
  anyOf?: readonly ValueSchemaSpec[]
  description?: string
  title?: string
  default?: unknown
  examples?: unknown
  required?: true
  [key: string]: unknown
}

export type ParameterSchemaSpec = Record<string, ValueSchemaSpec | undefined>

export interface JsonSchemaNode {
  type?: string
  properties?: Record<string, JsonSchemaNode>
  required?: string[]
  items?: JsonSchemaNode
  enum?: readonly unknown[]
  const?: unknown
  oneOf?: readonly JsonSchemaNode[]
  additionalProperties?: boolean
  description?: string
  title?: string
  default?: unknown
  examples?: unknown
}

function compileValue(spec: ValueSchemaSpec): JsonSchemaNode {
  const out: JsonSchemaNode = {}
  for (const key of ['description', 'title', 'default', 'examples'] as const) {
    if (Object.hasOwn(spec, key)) (out as Record<string, unknown>)[key] = spec[key]
  }
  if (spec.oneOf || spec.anyOf) {
    out.oneOf = (spec.oneOf ?? spec.anyOf ?? []).map(compileValue)
    return out
  }
  const type = spec.type ?? (Object.hasOwn(spec, 'const') ? typeof spec.const : undefined)
  if (type === 'object') {
    out.type = 'object'
    out.additionalProperties = spec.additionalProperties ?? false
    if (spec.properties) {
      const compiled = compilePropertyMap(spec.properties)
      out.properties = compiled.properties
      if (compiled.required) out.required = compiled.required
    }
    return out
  }
  if (type === 'array') {
    out.type = 'array'
    if (spec.items) out.items = compileValue(spec.items)
    return out
  }
  if (type === 'json' || type === undefined) return out
  out.type = type
  if (spec.enum !== undefined) out.enum = spec.enum
  if (spec.const !== undefined) out.const = spec.const
  return out
}

function compilePropertyMap(spec: ParameterSchemaSpec): { properties: Record<string, JsonSchemaNode>; required?: string[] } {
  const properties: Record<string, JsonSchemaNode> = {}
  const required: string[] = []
  for (const [key, raw] of Object.entries(spec)) {
    if (!raw) continue
    if (raw.required === true) required.push(key)
    const { required: _required, ...rest } = raw
    properties[key] = compileValue(rest)
  }
  return required.length > 0 ? { properties, required } : { properties }
}

/** 把工具定义里的参数表转成模型看到的 JSON Schema 对象。 */
export function parameterSchemaSpecToJsonSchema(spec: ParameterSchemaSpec): JsonSchemaNode & { type: 'object'; properties: Record<string, JsonSchemaNode> } {
  const { properties, required } = compilePropertyMap(spec ?? {})
  return { type: 'object', properties, ...(required ? { required } : {}) }
}

export function valueSchemaSpecToJsonSchema(spec: ValueSchemaSpec): JsonSchemaNode {
  return compileValue(spec)
}

export interface ToolRunContext {
  readonly agent?: AgentLike | undefined
  readonly signal?: AbortSignal | undefined
  readonly callId?: string | undefined
}

export interface AgentLike {
  readonly id: string
}

export interface ToolDefinition {
  readonly name: string
  readonly description: string
  readonly parameters: JsonSchemaNode
  readonly output?: {
    readonly schema: JsonSchemaNode
    render?: (args: unknown, value: unknown) => unknown
    presentationMeta?: (args: unknown, value: unknown) => JsonVal
  }
  readonly execute: (args: unknown, exec: ToolRunContext) => Promise<unknown>
  readonly presentCall?: (args: unknown) => unknown
  readonly [key: string]: unknown
}

export interface ToolRegistry {
  getAll(scope?: any): readonly ToolDefinition[]
  get?(name: string, scope?: any): ToolDefinition | undefined
}

export interface DefineToolOptions {
  readonly name: string
  readonly description: string
  readonly parameters: ParameterSchemaSpec
  readonly output: { readonly schema: ValueSchemaSpec; render: (args: unknown, value: JsonVal) => unknown }
  readonly execute: (args: unknown, exec: ToolRunContext) => Promise<unknown>
  readonly presentCall?: (args: unknown) => unknown
  readonly presentResult?: (args: unknown, value: unknown) => unknown
  readonly finalizeContent?: unknown
  readonly projectContent?: unknown
  readonly isConcurrencySafe?: (args: unknown) => boolean
  readonly timeoutMs?: number
}

/** 校验并构造一个工具定义（与 DSH 的 defineTool 形状一致）。 */
export function defineTool(options: DefineToolOptions): ToolDefinition {
  const parameters = parameterSchemaSpecToJsonSchema(options.parameters)
  const outputSchema = valueSchemaSpecToJsonSchema(options.output.schema)
  return {
    ...options,
    parameters,
    output: { schema: outputSchema, render: options.output.render as (args: unknown, value: unknown) => unknown },
    async execute(args: unknown, exec: ToolRunContext): Promise<unknown> {
      if (args !== null && typeof args === 'object' && !Array.isArray(args)) {
        const missing = (parameters.required ?? []).filter((key) => !Object.hasOwn(args as object, key))
        if (missing.length > 0) throw new Error(`invalid arguments: missing ${missing.join(', ')}`)
      } else if ((parameters.required?.length ?? 0) > 0) {
        throw new Error('invalid arguments: expected an object')
      }
      return await options.execute(args, exec)
    },
  }
}

export type ToolGuard = (input: { readonly name: string; readonly agent?: AgentLike | undefined; readonly args?: unknown }) => string | undefined

export interface ToolsService {
  include(registry: ToolRegistry): () => void
  get(name: string, scope?: unknown): ToolDefinition | undefined
  getAll(scope?: unknown): readonly ToolDefinition[]
  guard(guard: ToolGuard): () => void
  blocked(name: string, agent?: AgentLike | undefined, args?: unknown): string | undefined
  execute(name: string, args: unknown, agent: AgentLike, signal?: AbortSignal): Promise<unknown>
}

export class ToolsHub implements ToolsService {
  readonly #registries: ToolRegistry[] = []
  readonly #guards: ToolGuard[] = []

  include(registry: ToolRegistry): () => void {
    this.#registries.push(registry)
    return () => {
      const at = this.#registries.indexOf(registry)
      if (at >= 0) this.#registries.splice(at, 1)
    }
  }

  get(name: string, scope?: unknown): ToolDefinition | undefined {
    for (const registry of this.#registries) {
      const direct = registry.get?.(name, scope)
      if (direct) return direct
    }
    for (const registry of this.#registries) {
      const found = registry.getAll(scope).find((tool) => tool.name === name)
      if (found) return found
    }
    return undefined
  }

  getAll(scope?: unknown): readonly ToolDefinition[] {
    const out = new Map<string, ToolDefinition>()
    for (const registry of this.#registries) {
      for (const tool of registry.getAll(scope)) if (!out.has(tool.name)) out.set(tool.name, tool)
    }
    return [...out.values()]
  }

  guard(guard: ToolGuard): () => void {
    this.#guards.push(guard)
    return () => {
      const at = this.#guards.indexOf(guard)
      if (at >= 0) this.#guards.splice(at, 1)
    }
  }

  blocked(name: string, agent?: AgentLike | undefined, args?: unknown): string | undefined {
    for (const guard of this.#guards) {
      try {
        const reason = guard({ name, ...(agent === undefined ? {} : { agent }), ...(args === undefined ? {} : { args }) })
        if (reason !== undefined) return reason
      } catch { /* 守卫出错不拦工具 */ }
    }
    return undefined
  }

  async execute(name: string, args: unknown, agent: AgentLike, signal?: AbortSignal): Promise<unknown> {
    const tool = this.get(name, agent)
    if (!tool) throw new Error(`unknown tool: ${name}`)
    const reason = this.blocked(name, agent, args)
    if (reason !== undefined) throw new Error(reason)
    return await tool.execute(args, { agent, ...(signal === undefined ? {} : { signal }) })
  }
}
