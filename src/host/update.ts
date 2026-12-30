/**
 * 看有没有新版、点一下就更新。安装交给 DSH 的插件管理（`pluginManager`，rc.1 `updateBundle`、`removeBundle`、`installBundle`），这里不自己碰文件。
 *
 * - 用包名装的，走 DSH 自带的升级，装不上它会自己装回旧版。
 * - 用 GitHub 网址或安装包装的，DSH 不管升级。先移除再按包名装，装不上就照原来的来源装回去。
 * - 更新时这个插件会被停掉再起来，进度放在 `globalThis` 上，新起来的那一份才接得着。
 */
import { readFileSync } from 'node:fs'
import type { Context } from './runtime/context.js'
import type { UpdatePhase, UpdateView } from '../model/update.js'

const NAME = 'dsh-grind'
const REGISTRIES = ['https://registry.npmjs.org/', 'https://registry.npmmirror.com/']
const FRESH_MS = 6 * 3600_000
/** 没问到就早点再问，但别每次开主页都问。 */
const RETRY_MS = 10 * 60_000

interface Result { readonly application?: string }
interface Bundle { readonly name: string; readonly installed?: boolean; readonly enabled?: boolean; readonly source?: string; readonly removable?: boolean; readonly update?: string }
export interface PluginManager {
  listBundles(options: { readonly names: readonly string[] }): Promise<readonly Bundle[]>
  updateBundle?(name: string, version: string, options: { readonly registry?: string }): Promise<{ readonly result: Result; readonly restore?: Result }>
  removeBundle(name: string): Promise<Result>
  installBundle(spec: string, options: { readonly enabled?: boolean; readonly saveExact?: boolean; readonly registry?: string }): Promise<Result>
}
interface Shared { phase: UpdatePhase; latest?: string; askedAt?: number }

const shared = ((globalThis as Record<symbol, unknown>)[Symbol.for('dsh-grind.update')] ??= { phase: 'idle' }) as Shared
const ownVersion = (): string => (JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version

/** 只比正式版的三个数。 */
export function newer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('-')[0]!.split('.').map(Number))
  for (const i of [0, 1, 2]) if (x![i] !== y![i]) return (x![i] ?? 0) > (y![i] ?? 0)
  return false
}

/** 优先问官方源。连不上再用镜像，不让尚未同步的镜像抢先决定要装哪一版。 */
async function askLatest(): Promise<{ version: string; registry: string }> {
  for (const registry of REGISTRIES) {
    try {
      const response = await fetch(`${registry}${NAME}/latest`, { signal: AbortSignal.timeout(3000) })
      const { version } = await response.json() as { version?: unknown }
      if (response.ok && typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version)) return { version, registry }
    } catch { /* 离线不影响上课 */ }
  }
  throw new Error('no version')
}

const worked = (result: Result): boolean => result.application === 'applied' || result.application === 'restart-required'
const attempt = (task: () => Promise<Result>): Promise<Result> => Promise.resolve().then(task).catch(() => ({ application: 'failed' }))

export interface Updates { view(): Promise<UpdateView>; start(): Promise<UpdateView> }

export function createUpdates(manager: () => PluginManager | undefined, warn: (message: string) => void, { current = ownVersion(), ask = askLatest, state = shared } = {}): Updates {
  const getHost = (): PluginManager | undefined => { try { return manager() } catch { return undefined } }
  const bundle = async (host: PluginManager | undefined): Promise<Bundle | undefined> => {
    try { return (await host?.listBundles({ names: [NAME] }))?.find(({ name, installed }) => name === NAME && installed) } catch { return undefined }
  }
  /** 开发时用 `link:` 接进来的不动。 */
  const able = (found: Bundle | undefined, host: PluginManager | undefined): found is Bundle => {
    if (!found || !host || found.source?.startsWith('link:')) return false
    if (found.update === 'registry' && typeof host.updateBundle === 'function') return true
    return found.removable === true && !!found.source && typeof host.removeBundle === 'function' && typeof host.installBundle === 'function'
  }
  const look = async (): Promise<UpdateView> => {
    const host = getHost()
    const found = await bundle(host)
    const latest = state.latest !== undefined && newer(state.latest, current) ? state.latest : null
    return { current, latest, phase: state.phase, able: able(found, host) }
  }
  const run = async (host: PluginManager, found: Bundle, version: string, registry: string): Promise<UpdatePhase> => {
    if (found.update === 'registry' && host.updateBundle) {
      const { result, restore } = await host.updateBundle(NAME, version, { registry })
      if (worked(result)) return result.application === 'applied' ? 'idle' : 'restart'
      return restore && !worked(restore) ? 'gone' : 'failed'
    }
    const enabled = found.enabled !== false
    // 运行中不能移除的 DSH 会直接盖上去装
    const removed = worked(await attempt(() => host.removeBundle(NAME)))
    const result = await attempt(() => host.installBundle(`${NAME}@${version}`, { enabled, saveExact: true, registry }))
    if (worked(result)) return result.application === 'applied' ? 'idle' : 'restart'
    if (!removed) return 'failed'
    for (const spec of [found.source!, `${NAME}@${current}`]) if (worked(await attempt(() => host.installBundle(spec, { enabled })))) return 'failed'
    return 'gone'
  }
  return {
    async view() {
      if (state.phase !== 'running' && Date.now() - (state.askedAt ?? 0) > (state.latest ? FRESH_MS : RETRY_MS)) {
        state.askedAt = Date.now()
        try { state.latest = (await ask()).version } catch { /* 没网就当没有新版 */ }
      }
      return look()
    },
    async start() {
      const host = getHost()
      const found = await bundle(host)
      if (state.phase === 'running' || state.phase === 'restart' || !host || !able(found, host)) return look()
      state.phase = 'running'
      let target: Awaited<ReturnType<typeof ask>>
      try { target = await ask() } catch { state.phase = 'failed'; return look() }
      const shown = state.latest
      state.latest = target.version
      state.askedAt = Date.now()
      if ((shown !== undefined && shown !== target.version) || !newer(target.version, current)) { state.phase = 'idle'; return look() }
      // 不等它：这个插件自己会先被停掉，等不到回话
      void run(host, found, target.version, target.registry)
        .catch((): UpdatePhase => { warn('[diagnostic-tutor] plugin manager could not finish the update'); return 'failed' })
        .then((phase) => { state.phase = phase })
      return look()
    },
  }
}

export const hostUpdates = (ctx: Context): Updates =>
  createUpdates(() => (ctx.get as (name: string) => unknown)('pluginManager') as PluginManager | undefined, (message) => ctx.logger.warn(message))
