/** 独立版运行时冒烟测试：本地存储、工具 schema、HTTP 服务。 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { DomainFacility, defineDomain, domainTable } from '../src/host/runtime/storage.js'
import { parameterSchemaSpecToJsonSchema } from '../src/host/runtime/tools.js'
import { startStandalone } from '../src/host/standalone.js'
import type { RunningHost } from '../src/host/standalone.js'

describe('独立宿主运行时', () => {
  it('存储域写入后能重新打开读出来', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'grind-store-'))
    try {
      const changed: string[] = []
      const domain = defineDomain({ name: 'demo', version: 1, tables: { items: domainTable<string, { n: number }>(z.object({ n: z.number() })) } })
      const one = new DomainFacility((d, t, k) => changed.push(`${d}/${t}/${k}`), dir)
      const opened = await one.open(domain)
      await opened.table('items').put('a', { n: 2 })
      await opened.close()
      const two = new DomainFacility(() => {}, dir)
      const again = await two.open(domain)
      expect(again.table('items').get('a')).toEqual({ n: 2 })
      expect(again.table('items').size).toBe(1)
      await again.close()
      expect(changed).toContain('demo/items/a')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })

  it('工具参数表转成 JSON Schema', () => {
    const schema = parameterSchemaSpecToJsonSchema({
      q: { type: 'string', description: '问题', required: true },
      n: { type: 'integer' },
      kind: { type: 'string', enum: ['a', 'b'] },
    })
    expect(schema.type).toBe('object')
    expect(schema.required).toEqual(['q'])
    expect(schema.properties.q?.description).toBe('问题')
    expect(schema.properties.kind?.enum).toEqual(['a', 'b'])
  })

  describe('本地 HTTP 服务', () => {
    let host: RunningHost
    let home: string
    beforeAll(async () => {
      home = mkdtempSync(join(tmpdir(), 'grind-home-'))
      process.env.GRIND_HOME = home
      host = await startStandalone({ port: 0, host: '127.0.0.1', quiet: true })
    })
    afterAll(async () => {
      await host.close()
      delete process.env.GRIND_HOME
      rmSync(home, { recursive: true, force: true })
    })

    it('首页、设置和空主题列表可用', async () => {
      const page = await fetch(host.url)
      expect(page.status).toBe(200)
      expect(await page.text()).toContain('Grind')
      const settings = await (await fetch(`${host.url}/diagnostic-tutor/settings`)).json() as { ok: boolean; baseUrl: string }
      expect(settings.ok).toBe(true)
      expect(settings.baseUrl).toContain('http')
      const topics = await (await fetch(`${host.url}/diagnostic-tutor/study/topics`)).json() as { ok: boolean; topics: unknown[] }
      expect(topics.ok).toBe(true)
      expect(topics.topics).toEqual([])
    })

    it('能建一个空会话', async () => {
      const reply = await (await fetch(`${host.url}/diagnostic-tutor/study/room`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspaceId: 'local' }) })).json() as { ok: boolean; sessionId: string }
      expect(reply.ok).toBe(true)
      expect(reply.sessionId).toMatch(/^session-/)
    })
  })
})
