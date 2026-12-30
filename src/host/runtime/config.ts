/** 独立版本机配置：模型服务商、接口地址、Key、默认模型和思考强度。存在数据目录下的 config.json。 */
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import {
  DEEPSEEK_BASE_URL,
  DEEPSEEK_MODELS,
  defaultModelOf,
  inferProvider,
  presetOf,
  providerOf,
} from '../../model/providers.js'
import type { ProviderId } from '../../model/providers.js'
import { dataPath } from './paths.js'

export interface GrindConfig {
  /** 当前用的服务商：deepseek、opencode-go 或 custom（自定义 OpenAI 兼容接口）。 */
  provider: ProviderId
  /** OpenAI 兼容的 chat/completions 地址前缀，默认 DeepSeek。 */
  baseUrl: string
  apiKey: string
  /** 默认模型。 */
  model: string
  /** 可供选择的其他模型。 */
  models: string[]
  /** 默认的思考强度；没写就用模型自己的默认档。 */
  reasoningEffort?: string | undefined
  /** 语音合成/识别、联网检索用的 DeepSeek 接口地址，默认继承 baseUrl 的站点。 */
  deepseekBaseUrl?: string | undefined
}

export const DEFAULT_BASE_URL = DEEPSEEK_BASE_URL
export const DEFAULT_MODELS = [...DEEPSEEK_MODELS]

let cached: GrindConfig | undefined
let loaded = false

export function configFile(): string {
  return dataPath('config.json')
}

function envConfig(): Partial<GrindConfig> {
  const baseUrl = process.env.GRIND_BASE_URL || process.env.OPENAI_BASE_URL
  const model = process.env.GRIND_MODEL || process.env.OPENAI_MODEL
  const provider = process.env.GRIND_PROVIDER ? providerOf(process.env.GRIND_PROVIDER) : undefined
  const reasoningEffort = process.env.GRIND_REASONING_EFFORT
  return {
    ...(provider ? { provider } : {}),
    ...(baseUrl ? { baseUrl } : {}),
    ...(model ? { model } : {}),
    ...(reasoningEffort ? { reasoningEffort } : {}),
  }
}

export async function loadConfig(force = false): Promise<GrindConfig> {
  if (loaded && !force && cached) return cached
  let file: Partial<GrindConfig> = {}
  try {
    const raw = JSON.parse(await readFile(configFile(), 'utf8')) as Partial<GrindConfig>
    if (raw && typeof raw === 'object') file = raw
  } catch { /* 还没配置过 */ }
  const env = envConfig()
  const rawProvider = env.provider ?? file.provider
  const provider = rawProvider !== undefined ? providerOf(rawProvider) : inferProvider(env.baseUrl ?? file.baseUrl)
  const preset = presetOf(provider)
  const baseUrl = (env.baseUrl ?? file.baseUrl ?? (provider === 'custom' ? DEFAULT_BASE_URL : preset.baseUrl || DEFAULT_BASE_URL)).replace(/\/+$/, '')
  const opencodeKey = provider === 'opencode-go' && process.env.OPENCODE_API_KEY ? process.env.OPENCODE_API_KEY : undefined
  const otherKey = provider === 'opencode-go' ? undefined : process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY
  const apiKey = process.env.GRIND_API_KEY ?? opencodeKey ?? otherKey ?? file.apiKey ?? ''
  const model = (env.model ?? file.model ?? defaultModelOf(provider)).trim() || defaultModelOf(provider)
  const storedModels = Array.isArray(file.models) ? file.models.map((one) => String(one).trim()).filter((one) => one.length > 0) : []
  const models = storedModels.length > 0 ? storedModels : provider === 'deepseek' ? [...DEFAULT_MODELS] : []
  if (!models.includes(model)) models.unshift(model)
  const effort = env.reasoningEffort ?? file.reasoningEffort
  const reasoningEffort = typeof effort === 'string' && effort.trim().length > 0 ? effort.trim() : undefined
  cached = {
    provider,
    baseUrl,
    apiKey,
    model,
    models,
    ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
    ...(file.deepseekBaseUrl ? { deepseekBaseUrl: file.deepseekBaseUrl } : {}),
  }
  loaded = true
  return cached
}

export function peekConfig(): GrindConfig | undefined {
  return cached
}

export async function saveConfig(patch: Partial<GrindConfig>): Promise<GrindConfig> {
  const before = await loadConfig()
  const provider = patch.provider === undefined ? before.provider : providerOf(patch.provider)
  const providerChanged = provider !== before.provider
  const preset = presetOf(provider)
  const fallbackBase = provider === 'custom' ? DEFAULT_BASE_URL : preset.baseUrl || DEFAULT_BASE_URL
  const baseUrl = patch.baseUrl !== undefined
    ? patch.baseUrl.trim().replace(/\/+$/, '') || fallbackBase
    : providerChanged ? fallbackBase : before.baseUrl
  // 换了服务商，旧服务商的 Key 不跟着过去
  const apiKey = patch.apiKey !== undefined ? patch.apiKey.trim() : providerChanged ? '' : before.apiKey
  const model = (patch.model !== undefined ? patch.model.trim() : providerChanged ? '' : before.model) || defaultModelOf(provider) || before.model || DEFAULT_MODELS[0]!
  const fallbackModels = providerChanged ? (provider === 'deepseek' ? [...DEFAULT_MODELS] : []) : before.models
  let models = patch.models && patch.models.length > 0
    ? patch.models.map((one) => one.trim()).filter((one) => one.length > 0)
    : fallbackModels
  if (!models.includes(model)) models = [model, ...models]
  const reasoningEffort = patch.reasoningEffort !== undefined
    ? (patch.reasoningEffort.trim() || undefined)
    : providerChanged ? undefined : before.reasoningEffort
  const next: GrindConfig = {
    provider,
    baseUrl,
    apiKey,
    model,
    models,
    ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
    ...(patch.deepseekBaseUrl !== undefined
      ? (patch.deepseekBaseUrl.trim() ? { deepseekBaseUrl: patch.deepseekBaseUrl.trim() } : {})
      : before.deepseekBaseUrl !== undefined ? { deepseekBaseUrl: before.deepseekBaseUrl } : {}),
  }
  const file = configFile()
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  const temp = `${file}.${process.pid}.part`
  await writeFile(temp, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 })
  await rename(temp, file)
  await chmod(file, 0o600).catch(() => undefined)
  cached = next
  loaded = true
  return next
}

/** DeepSeek 专用接口（云语音、联网检索）用的 Key。换成 OpenCode Go 时不把它的 Key 发过去。 */
export async function apiKey(): Promise<string | undefined> {
  const config = await loadConfig()
  if (config.provider === 'opencode-go') return undefined
  return config.apiKey.length > 0 ? config.apiKey : undefined
}

export function deepseekBase(): string {
  const config = peekConfig()
  const provider = providerOf(config?.provider)
  const base = config?.deepseekBaseUrl || (provider === 'opencode-go' ? DEFAULT_BASE_URL : config?.baseUrl || DEFAULT_BASE_URL)
  return base.replace(/\/+$/, '')
}
