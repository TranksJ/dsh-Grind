/**
 * 本地 JSON 存储，接口照 DSH 的 domain 表收窄实现：
 * - 读是同步的（内存里），写排队并原子写回文件；
 * - 每个域一个文件：`<数据目录>/domains/<域名>.json`；
 * - 写成功以后发 `domain/changed`，让课程/白板的工具注册表跟着刷新。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ZodType } from 'zod'

import { dataPath } from './paths.js'

export interface DomainTableSpec<K extends string = string, V = unknown> {
  readonly valueSchema?: ZodType<V>
  readonly __key?: K
}

export interface DomainSpec {
  readonly name: string
  readonly version: number
  readonly layout?: 'single' | 'per-record'
  readonly invalidRecords?: 'backup-and-skip'
  readonly tables: Record<string, DomainTableSpec>
}

export interface KvTable<K extends string = string, V = unknown> {
  get(key: K): V | undefined
  entries(): IterableIterator<[K, V]>
  keys(): IterableIterator<K>
  readonly size: number
  put(key: K, value: V): Promise<void>
  delete(key: K): Promise<boolean>
  deleteMany(keys: readonly K[]): Promise<number>
  update(key: K, fn: (current: V) => V): Promise<V>
}

export interface Domain<S extends DomainSpec = DomainSpec> {
  readonly name: string
  table<N extends keyof S['tables'] & string>(name: N): KvTable<string, S['tables'][N] extends DomainTableSpec<string, infer V> ? V : unknown>
  close(): Promise<void>
}

export function domainTable<K extends string = string, V = unknown>(schema?: ZodType<V>): DomainTableSpec<K, V> {
  return schema === undefined ? {} : { valueSchema: schema }
}

export function defineDomain<S extends DomainSpec>(spec: S): S {
  return spec
}

interface Stored {
  version: number
  tables: Record<string, Record<string, unknown>>
}

type Changed = (domain: string, table: string, key: string) => void

export class DomainFacility {
  readonly #dir: string
  readonly #changed: Changed
  readonly #open = new Map<string, LocalDomain>()

  constructor(changed: Changed = () => {}, dir = dataPath('domains')) {
    this.#dir = dir
    this.#changed = changed
  }

  get dir(): string { return this.#dir }

  async open<S extends DomainSpec>(spec: S): Promise<Domain<S>> {
    const existing = this.#open.get(spec.name)
    if (existing) return existing as unknown as Domain<S>
    const file = join(this.#dir, `${spec.name}.json`)
    let stored: Stored = { version: spec.version, tables: {} }
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8')) as Partial<Stored>
      if (parsed && typeof parsed === 'object' && parsed.tables && typeof parsed.tables === 'object') {
        stored = { version: typeof parsed.version === 'number' ? parsed.version : spec.version, tables: parsed.tables }
      }
    } catch { /* 第一次打开，或还没写过 */ }
    const domain = new LocalDomain(spec, stored, file, this.#changed)
    this.#open.set(spec.name, domain)
    return domain as unknown as Domain<S>
  }

  get(name: string): LocalDomain | undefined { return this.#open.get(name) }

  async closeAll(): Promise<void> {
    for (const domain of [...this.#open.values()]) await domain.close()
    this.#open.clear()
  }
}

class LocalDomain implements Domain {
  readonly name: string
  readonly #spec: DomainSpec
  readonly #file: string
  readonly #changed: Changed
  readonly #tables = new Map<string, LocalTable<unknown>>()
  readonly #chain: Promise<unknown>[] = []
  #closed = false

  constructor(spec: DomainSpec, stored: Stored, file: string, changed: Changed) {
    this.name = spec.name
    this.#spec = spec
    this.#file = file
    this.#changed = changed
    for (const [name, decl] of Object.entries(spec.tables)) {
      const raw = stored.tables[name]
      const map = new Map<string, unknown>()
      if (raw && typeof raw === 'object') {
        for (const [key, value] of Object.entries(raw)) {
          if (decl.valueSchema) {
            const parsed = decl.valueSchema.safeParse(value)
            if (parsed.success) map.set(key, parsed.data)
            else if (spec.invalidRecords !== 'backup-and-skip') throw new Error(`invalid record in ${spec.name}/${name}/${key}`)
          } else {
            map.set(key, value)
          }
        }
      }
      this.#tables.set(name, new LocalTable(this, name, map))
    }
  }

  table(name: string): KvTable<string, any> {
    const table = this.#tables.get(name)
    if (!table) throw new Error(`undeclared table ${this.name}/${name}`)
    return table
  }

  enqueue<T>(work: () => Promise<T>): Promise<T> {
    if (this.#closed) return Promise.reject(new Error(`domain ${this.name} is closed`))
    const run = this.#tail().then(work, work)
    this.#chain.push(run.catch(() => undefined))
    return run
  }

  #tail(): Promise<unknown> {
    return this.#chain.at(-1) ?? Promise.resolve()
  }

  async persist(): Promise<void> {
    const tables: Record<string, Record<string, unknown>> = {}
    for (const [name, table] of this.#tables) {
      const records: Record<string, unknown> = {}
      for (const [key, value] of table.entries()) records[key] = value
      tables[name] = records
    }
    const body = JSON.stringify({ version: this.#spec.version, tables })
    await mkdir(dirname(this.#file), { recursive: true })
    const temp = `${this.#file}.${process.pid}.part`
    await writeFile(temp, body, 'utf8')
    await rename(temp, this.#file)
  }

  notify(table: string, key: string): void {
    try { this.#changed(this.name, table, key) } catch { /* 监听器出错不影响写入 */ }
  }

  async close(): Promise<void> {
    if (this.#closed) return
    this.#closed = true
    await Promise.allSettled(this.#chain)
  }
}

class LocalTable<V> implements KvTable<string, V> {
  constructor(private readonly domain: LocalDomain, private readonly name: string, private readonly map: Map<string, V>) {}

  get(key: string): V | undefined { return this.map.get(key) }
  entries(): IterableIterator<[string, V]> { return new Map(this.map).entries() }
  keys(): IterableIterator<string> { return new Map(this.map).keys() }
  get size(): number { return this.map.size }

  put(key: string, value: V): Promise<void> {
    return this.domain.enqueue(async () => {
      this.map.set(key, value)
      await this.domain.persist()
      this.domain.notify(this.name, key)
    })
  }

  delete(key: string): Promise<boolean> {
    return this.domain.enqueue(async () => {
      if (!this.map.has(key)) return false
      this.map.delete(key)
      await this.domain.persist()
      this.domain.notify(this.name, key)
      return true
    })
  }

  deleteMany(keys: readonly string[]): Promise<number> {
    return this.domain.enqueue(async () => {
      let removed = 0
      const touched: string[] = []
      for (const key of new Set(keys)) {
        if (this.map.delete(key)) { removed += 1; touched.push(key) }
      }
      if (removed === 0) return 0
      await this.domain.persist()
      for (const key of touched) this.domain.notify(this.name, key)
      return removed
    })
  }

  update(key: string, fn: (current: V) => V): Promise<V> {
    return this.domain.enqueue(async () => {
      if (!this.map.has(key)) throw new Error(`missing key ${key}`)
      const next = fn(this.map.get(key) as V)
      this.map.set(key, next)
      await this.domain.persist()
      this.domain.notify(this.name, key)
      return next
    })
  }
}
