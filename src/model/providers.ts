/** 模型服务商：地址、默认模型和思考档位。设置界面与服务端共用。 */
import type { ModelPick } from './own-model.js'

export const PROVIDER_IDS = ['deepseek', 'opencode-go', 'custom'] as const
export type ProviderId = (typeof PROVIDER_IDS)[number]

export interface ProviderPreset {
  readonly id: ProviderId
  readonly name: string
  readonly baseUrl: string
  readonly models: readonly string[]
}

export const DEFAULT_PROVIDER: ProviderId = 'deepseek'
export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com'
export const DEEPSEEK_MODELS = ['deepseek-chat', 'deepseek-reasoner'] as const
export const OPENCODE_GO_BASE_URL = 'https://opencode.ai/inference/go/openai/v1'

export const PROVIDERS: readonly ProviderPreset[] = [
  { id: 'deepseek', name: 'DeepSeek', baseUrl: DEEPSEEK_BASE_URL, models: DEEPSEEK_MODELS },
  { id: 'opencode-go', name: 'OpenCode Go', baseUrl: OPENCODE_GO_BASE_URL, models: [] },
  { id: 'custom', name: '自定义（OpenAI 兼容）', baseUrl: '', models: [] },
]

/** 思考档位的显示名。OpenCode Go 各家模型的取值都在这里面。 */
export const EFFORT_LABELS: Record<string, string> = {
  none: '不思考',
  minimal: '极少',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '超高',
  max: '最高',
}
export const EFFORT_IDS = Object.keys(EFFORT_LABELS) as readonly string[]
export const effortLabel = (id: string): string => EFFORT_LABELS[id] ?? id

/** 拿不到模型元数据时每个服务商摆出来的档位。 */
export const DEFAULT_EFFORTS: Readonly<Record<ProviderId, readonly string[]>> = {
  deepseek: ['low', 'medium', 'high'],
  'opencode-go': ['low', 'medium', 'high', 'xhigh', 'max'],
  custom: ['low', 'medium', 'high'],
}

export const providerOf = (value: unknown): ProviderId =>
  typeof value === 'string' && (PROVIDER_IDS as readonly string[]).includes(value) ? value as ProviderId : DEFAULT_PROVIDER

export const presetOf = (id: ProviderId): ProviderPreset =>
  PROVIDERS.find((one) => one.id === id) ?? PROVIDERS[0]!

export const providerName = (id: ProviderId): string => presetOf(id).name

/** 还没选模型时先用哪一个。OpenCode Go 的完整清单要联网取，这里只是兜底。 */
export const defaultModelOf = (id: ProviderId): string =>
  presetOf(id).models[0] ?? (id === 'opencode-go' ? 'deepseek-v4.1-flash' : DEEPSEEK_MODELS[0])

/** 老配置没写 provider 时按地址认出来。 */
export function inferProvider(baseUrl: unknown): ProviderId {
  if (typeof baseUrl === 'string' && /opencode\.ai\/inference\/go/i.test(baseUrl)) return 'opencode-go'
  return DEFAULT_PROVIDER
}

export const isOpenCodeGo = (provider: unknown, baseUrl?: unknown): boolean =>
  provider === 'opencode-go' || (provider === undefined && inferProvider(baseUrl) === 'opencode-go')

/** OpenCode Go 的模型列表地址。对话地址是 `.../openai/v1`，模型列表在 `.../v1/models`。 */
export function openCodeModelsUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '') || OPENCODE_GO_BASE_URL
  if (/\/openai\/v1$/.test(clean)) return `${clean.replace(/\/openai\/v1$/, '')}/v1/models`
  if (/\/v1$/.test(clean)) return `${clean}/models`
  return `${clean}/v1/models`
}

/** 配置里的默认模型选择。 */
export function defaultPickOf(config: { readonly provider?: unknown; readonly model: string; readonly reasoningEffort?: string | undefined }): ModelPick {
  return {
    provider: providerOf(config.provider),
    model: config.model,
    ...(config.reasoningEffort === undefined || config.reasoningEffort === '' ? {} : { reasoningEffort: config.reasoningEffort }),
  }
}
