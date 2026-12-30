/** 独立版的本地数据目录。默认 ~/.grind，可用 GRIND_HOME 改到别处。 */
import { homedir } from 'node:os'
import { join } from 'node:path'

export function dataDir(): string {
  return process.env.GRIND_HOME || join(homedir(), '.grind')
}

export function dataPath(...parts: string[]): string {
  return join(dataDir(), ...parts)
}
