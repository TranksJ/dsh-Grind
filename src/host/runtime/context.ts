/**
 * 独立版宿主上下文：只保留业务模块实际用到的几样能力（取服务、注册清理、事件）。
 * 接口按原来 DSH/Cordis 的用法收窄，方便原模块少改。
 */
import type { IncomingMessage, ServerResponse } from 'node:http'

export type EventListener = (...args: never[]) => unknown

export interface LoggerLike {
  debug(message: string, ...args: unknown[]): void
  info(message: string, ...args: unknown[]): void
  warn(message: string, ...args: unknown[]): void
  error(message: string, ...args: unknown[]): void
}

export interface WebRoute {
  kind: 'prefix' | 'exact'
  path: string
  auth?: 'required' | 'anonymous' | 'deny'
  handler: (req: IncomingMessage, res: ServerResponse, peer?: unknown) => Promise<void> | void
}

export interface WebServerLike {
  register(route: WebRoute): () => void
}

export class AppContext {
  readonly #services = new Map<string, unknown>()
  readonly #listeners = new Map<string, Set<(...args: unknown[]) => unknown>>()
  readonly #disposers: (() => unknown)[] = []
  readonly #pending: { deps: string[]; run: (scope: AppContext) => unknown }[] = []

  readonly logger: LoggerLike

  constructor(log: Partial<LoggerLike> = {}) {
    const quiet = process.env.GRIND_DEBUG !== '1'
    this.logger = {
      debug: (...args) => { if (!quiet) log.debug?.(...args) },
      info: log.info ?? ((message, ...args) => console.log(message, ...args)),
      warn: log.warn ?? ((message, ...args) => console.warn(message, ...args)),
      error: log.error ?? ((message, ...args) => console.error(message, ...args)),
    }
  }

  provide(name: string, value: unknown): void {
    this.#services.set(name, value)
    const waiting = [...this.#pending]
    for (const item of waiting) {
      if (!item.deps.every((dep) => this.#services.has(dep))) continue
      this.#pending.splice(this.#pending.indexOf(item), 1)
      try { item.run(this) } catch (error) { this.logger.warn(`[grind] service ${item.deps.join(',')} callback failed: ${String(error)}`) }
    }
  }

  get(name: string): any {
    return this.#services.get(name)
  }

  effect(work: () => unknown): () => void {
    const dispose = work()
    if (typeof dispose === 'function') this.#disposers.push(dispose as () => unknown)
    return () => { if (typeof dispose === 'function') (dispose as () => unknown)() }
  }

  on(name: string, listener: (...args: any[]) => unknown): () => void {
    const set = this.#listeners.get(name) ?? new Set()
    set.add(listener)
    this.#listeners.set(name, set)
    return () => { set.delete(listener) }
  }

  emit(name: string, ...args: unknown[]): void {
    for (const listener of [...(this.#listeners.get(name) ?? [])]) {
      try {
        const result = listener(...args)
        if (result instanceof Promise) result.catch((error) => this.logger.warn(`[grind] listener ${name} failed: ${String(error)}`))
      } catch (error) {
        this.logger.warn(`[grind] listener ${name} failed: ${String(error)}`)
      }
    }
  }

  /** 瀑布事件：`next` 继续交给后面的监听器，最后落到 `initial`。 */
  async emitWaterfall<T>(name: string, payload: unknown, initial: T): Promise<T> {
    const chain = [...(this.#listeners.get(name) ?? [])] as ((p: unknown, next: () => Promise<T>) => Promise<T> | T)[]
    let index = 0
    const step = async (): Promise<T> => {
      const listener = chain[index++]
      if (!listener) return initial
      return await listener(payload, step)
    }
    return await step()
  }

  inject(deps: readonly string[], run: (scope: AppContext) => unknown): void {
    if (deps.every((dep) => this.#services.has(dep))) run(this)
    else this.#pending.push({ deps: [...deps], run })
  }

  /** 逆序执行注册的清理函数。 */
  async close(): Promise<void> {
    const list = this.#disposers.splice(0).reverse()
    for (const dispose of list) {
      try { await dispose() } catch (error) { this.logger.warn(`[grind] cleanup failed: ${String(error)}`) }
    }
    this.#listeners.clear()
    this.#services.clear()
  }
}

export type Context = AppContext
