/** 独立版运行时冒烟测试：本地存储、工具 schema、HTTP 服务。 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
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

    it('模型设置能切到 OpenCode Go，保存服务商、模型、思考强度和 Key', async () => {
      const settings = (path = '', body?: unknown) => fetch(`${host.url}/diagnostic-tutor/settings${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      expect(await (await settings()).json()).toMatchObject({ ok: true, provider: 'deepseek', reasoningEffort: '' })

      const saved = await (await settings('/save', {
        provider: 'opencode-go', baseUrl: 'https://opencode.ai/inference/go/openai/v1', apiKey: 'oc_sk_test', model: 'deepseek-v4-pro', reasoningEffort: 'max',
      })).json() as { ok: boolean; provider: string; model: string; reasoningEffort: string; hasKey: boolean }
      expect(saved).toMatchObject({ ok: true, provider: 'opencode-go', model: 'deepseek-v4-pro', reasoningEffort: 'max', hasKey: true })
      expect(JSON.parse(readFileSync(join(home, 'config.json'), 'utf8'))).toMatchObject({ provider: 'opencode-go', model: 'deepseek-v4-pro', reasoningEffort: 'max', apiKey: 'oc_sk_test' })

      // 同一个服务商留空 Key 就保持原来的；清空思考强度能存回去
      const kept = await (await settings('/save', { provider: 'opencode-go', baseUrl: 'https://opencode.ai/inference/go/openai/v1', model: 'deepseek-v4.1-flash', reasoningEffort: '' })).json() as { hasKey: boolean; model: string; reasoningEffort: string }
      expect(kept).toMatchObject({ hasKey: true, model: 'deepseek-v4.1-flash', reasoningEffort: '' })
      // 换服务商不会把旧服务商的 Key 带过去
      const switched = await (await settings('/save', { provider: 'deepseek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' })).json() as { provider: string; hasKey: boolean }
      expect(switched).toMatchObject({ provider: 'deepseek', hasKey: false })
    })

    it('OpenCode Go 的模型列表只留对话模型，带上思考档位和 Key', async () => {
      const real = globalThis.fetch
      const calls: { url: string; headers: Record<string, string> }[] = []
      vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        if (url.startsWith('https://opencode.ai/')) {
          calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> })
          return Response.json({ data: [
            { id: 'ds-flash', name: 'DeepSeek Flash', type: 'chat', capabilities: { reasoning: { supported: true, effort: ['low', 'high', 'max'] } }, modalities: { input: ['text', 'image/png'] } },
            { id: 'ds-pro', name: 'DeepSeek Pro', type: 'chat', capabilities: { reasoning: { supported: true, effort: ['high', 'max'] } }, modalities: { input: ['text'] } },
            { id: 'jev', name: 'Jev', type: 'decision', modalities: { input: ['text'] } },
          ] })
        }
        return real(input, init)
      })
      try {
        const reply = await (await fetch(`${host.url}/diagnostic-tutor/settings/models`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ provider: 'opencode-go', baseUrl: 'https://opencode.ai/inference/go/openai/v1', apiKey: 'oc_sk_look', refresh: true }) })).json() as { ok: boolean; models: { id: string; name: string; efforts: string[]; seesImages: boolean }[] }
        expect(reply.ok).toBe(true)
        expect(reply.models).toEqual([
          { id: 'ds-flash', name: 'DeepSeek Flash', efforts: ['low', 'high', 'max'], seesImages: true },
          { id: 'ds-pro', name: 'DeepSeek Pro', efforts: ['high', 'max'], seesImages: false },
        ])
        expect(calls).toHaveLength(1)
        expect(calls[0]).toMatchObject({ url: 'https://opencode.ai/inference/go/v1/models', headers: { authorization: 'Bearer oc_sk_look', 'x-opencode-session': expect.any(String), 'user-agent': 'grind' } })
        expect((await fetch(`${host.url}/diagnostic-tutor/settings/models`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ provider: 'deepseek' }) })).status).toBe(400)
      } finally { vi.unstubAllGlobals() }
    })
  })
})
