/** 插画：每个学科有自己的封面，文件都用上了，总大小没有失控，该写的作者写了。 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Cover, paletteOf } from '../src/client/ui/cover.js'

const ART = resolve(import.meta.dirname, '../src/client/ui/art')
const files = readdirSync(ART).filter((name) => name.endsWith('.webp'))
const srcOf = (title: string): string => /src="([^"]+)"/.exec(renderToStaticMarkup(<Cover title={title} />))![1]!

describe('covers', () => {
  const topics = { chinese: '文言文常见虚词', math: '导数的直觉', english: '英语写作', physics: '为什么天空是蓝的', chemistry: '化学键', biology: '光合作用', history: '罗马共和国', geography: '板块运动和地震', politics: '供给和需求', it: 'HTTP 缓存', music: '乐理入门', art: '素描基础', sport: '马拉松训练', other: '怎么做决定' }

  it('gives every subject its own picture and falls back to the general one', () => {
    for (const [name, title] of Object.entries(topics)) expect(srcOf(title), title).toContain(`/${name}.webp`)
    expect(srcOf('')).toContain('/other.webp')
  })

  it('stays decorative: hidden from screen readers, palette follows the picture', () => {
    const html = renderToStaticMarkup(<Cover title="Python 列表" />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('alt=""')
    expect(html).toContain(`dt2-art-${paletteOf('Python 列表')}`)
  })
})

describe('art files', () => {
  it('are all used and stay small enough to ship inside client.js', () => {
    const code = ['cover.tsx', 'things.tsx'].map((name) => readFileSync(join(ART, '..', name), 'utf8')).join('')
    for (const name of files) expect(code, name).toContain(`/art/${name}'`)
    expect(files.reduce((sum, name) => sum + statSync(join(ART, name)).size, 0)).toBeLessThan(2_600_000)
  })

  it('credit both original authors and the licence next to the files', () => {
    const text = readFileSync(join(ART, 'README.md'), 'utf8')
    for (const word of ['上善无形', 'ZipZipPipe', 'CC BY-NC-SA 4.0']) expect(text).toContain(word)
  })
})
