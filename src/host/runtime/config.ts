/** 独立版本机配置：模型 API 地址、Key、默认模型。存在数据目录下的 config.json。 */
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import { dataPath } from './paths.js'

export interface GrindConfig {
  /** OpenAI 兼容的 chat/completions 地址前缀，默认 DeepSeek。 */
  baseUrl: string
  apiKey: string
  /** 默认模型。 */
  model: string
  /** 可供选择的其他模型。 */
  models: string[]
  /** 语音合成/识别、联网检索用的 DeepSeek 接口地址，默认继承 baseUrl 的站点。 */
  deepseekBaseUrl?: string | undefined
}

export const DEFAULT_BASE_URL = 'https://api.deepseek.com'
export const DEFAULT_MODELS = ['deepseek-chat', 'deepseek-reasoner']

let cached: GrindConfig | undefined
let loaded = false

export function configFile(): string {
  return dataPath('config.json')
}

function envConfig(): Partial<GrindConfig> {
  const baseUrl = process.env.GRIND_BASE_URL || process.env.OPENAI_BASE_URL
  const apiKey = process.env.GRIND_API_KEY || process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY
  const model = process.env.GRIND_MODEL || process.env.OPENAI_MODEL
  return {
    ...(baseUrl ? { baseUrl } : {}),
    ...(apiKey ? { apiKey } : {}),
    ...(model ? { model } : {}),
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
  const baseUrl = (env.baseUrl ?? file.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '')
  const apiKey = env.apiKey ?? file.apiKey ?? ''
  const model = env.model ?? file.model ?? DEFAULT_MODELS[0]!
  const models = Array.isArray(file.models) && file.models.length > 0 ? file.models.filter((one) => typeof one === 'string' && one.length > 0) : [...DEFAULT_MODELS]
  if (!models.includes(model)) models.unshift(model)
  cached = { baseUrl, apiKey, model, models, ...(file.deepseekBaseUrl ? { deepseekBaseUrl: file.deepseekBaseUrl } : {}) }
  loaded = true
  return cached
}

export function peekConfig(): GrindConfig | undefined {
  return cached
}

export async function saveConfig(patch: Partial<GrindConfig>): Promise<GrindConfig> {
  const before = await loadConfig()
  const next: GrindConfig = {
    baseUrl: (patch.baseUrl ?? before.baseUrl).trim().replace(/\/+$/, '') || DEFAULT_BASE_URL,
    apiKey: patch.apiKey !== undefined ? patch.apiKey.trim() : before.apiKey,
    model: (patch.model ?? before.model).trim() || DEFAULT_MODELS[0]!,
    models: patch.models ? patch.models.map((one) => one.trim()).filter(Boolean) : before.models,
    ...(patch.deepseekBaseUrl !== undefined ? { deepseekBaseUrl: patch.deepseekBaseUrl.trim() || undefined } : before.deepseekBaseUrl !== undefined ? { deepseekBaseUrl: before.deepseekBaseUrl } : {}),
  }
  if (!next.models.includes(next.model)) next.models = [next.model, ...next.models]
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

export async function apiKey(): Promise<string | undefined> {
  const key = (await loadConfig()).apiKey
  return key.length > 0 ? key : undefined
}

export function deepseekBase(): string {
  const config = peekConfig()
  return (config?.deepseekBaseUrl || config?.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '')
}
