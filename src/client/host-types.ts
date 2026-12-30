/** 界面里少数还保留的宿主主题/本地化类型，不依赖任何 DSH 包。 */
export type UseBoardProjection = (key: 'dtutor' | 'wblecture') => number | undefined

export interface HostLocaleService {
  getLocale?(): { readonly active?: string }
}
