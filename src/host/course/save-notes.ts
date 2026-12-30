/** 把小抄存进本地「学习笔记」文件夹。只新建不覆盖：同名已有就在后面加数字。 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { Context } from '../runtime/context.js'
import { dataPath } from '../runtime/paths.js'

export type SaveProblem = 'no-workspace' | 'read-only' | 'failed'
export class SaveError extends Error {
  constructor(readonly code: SaveProblem) { super(code) }
}
const FOLDER = { zh: '学习笔记', en: 'Study notes' } as const
const TRIES = 50

/** 主题是学习者随便写的，去掉文件名里不能用的字。 */
export function fileName(topic: string): string {
  const name = topic.replace(/[\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^[.\s]+/, '').slice(0, 60).trim()
  return name || 'notes'
}

export async function saveNotes(ctx: Context, _sessionId: string, topic: string, locale: 'zh' | 'en', text: string): Promise<string> {
  const dir = dataPath('notes', FOLDER[locale])
  try {
    await mkdir(dir, { recursive: true })
    for (let no = 1; no <= TRIES; no += 1) {
      const name = `${fileName(topic)}${no === 1 ? '' : ` ${no}`}.md`
      try {
        await writeFile(join(dir, name), text, { encoding: 'utf8', flag: 'wx' })
        return `${FOLDER[locale]}/${name}`
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue
        throw error
      }
    }
  } catch (error) {
    ctx.logger.warn(`[diagnostic-tutor] could not save the notes: ${String(error)}`)
  }
  throw new SaveError('failed')
}
