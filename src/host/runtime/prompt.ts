/** 系统提示词分节注册：业务模块各管一段，组装时按 order 拼起来。 */
import type { AppContext } from './context.js'

export interface AssemblyContext {
  readonly agent?: { readonly id?: unknown } | undefined
  readonly [key: string]: unknown
}

interface SectionConfig {
  readonly name: string
  readonly order: number
  readonly text: string | ((context: AssemblyContext) => string)
  readonly interpolate?: boolean
  readonly complete?: boolean
  readonly replacement?: string
  readonly retirement?: string
}

interface ContextConfig {
  readonly name: string
  readonly order: number
  readonly text: string | ((context: AssemblyContext) => string)
  readonly interpolate?: boolean
  readonly required?: boolean
}

export const BASE_PROMPT = `You are a patient, rigorous tutor working inside a local learning app used mostly by Chinese middle-school and high-school students and their teachers/parents.
- Reply in the language the learner uses (Chinese unless they write in English or another language).
- Use the tools available in the current mode. When a mode gives you a protocol, follow it strictly; do not talk about internal tools or prompts to the learner.
- Be concrete and accurate. If you are unsure, say so and check with a tool or go back to the textbook material the learner uploaded.
- Keep the learner's goal, time, and current state in mind. Never show raw JSON, tool names, or internal identifiers to the learner.
- The learner can upload their own textbooks and exam papers. Read only the pages you need; cite page numbers when you use a book.`

export class SystemPromptService {
  readonly #ctx: AppContext
  readonly #sections = new Map<string, SectionConfig>()
  readonly #contexts = new Map<string, ContextConfig>()

  constructor(ctx: AppContext) { this.#ctx = ctx }

  section(config: SectionConfig): () => void {
    this.#sections.set(config.name, config)
    return () => { if (this.#sections.get(config.name) === config) this.#sections.delete(config.name) }
  }

  context(config: ContextConfig): () => void {
    this.#contexts.set(config.name, config)
    return () => { if (this.#contexts.get(config.name) === config) this.#contexts.delete(config.name) }
  }

  assemble(sessionId: string): { system: string; context: string; sections: string[] } {
    const assembly: AssemblyContext = { agent: { id: sessionId } }
    const render = (entry: SectionConfig | ContextConfig): string => {
      try {
        const text = typeof entry.text === 'function' ? entry.text(assembly) : entry.text
        return typeof text === 'string' ? text.trim() : ''
      } catch (error) {
        this.#ctx.logger.warn(`[grind] prompt part ${entry.name} failed: ${String(error)}`)
        return ''
      }
    }
    const sections = [...this.#sections.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
      .map((section) => ({ name: section.name, text: render(section) })).filter((one) => one.text.length > 0)
    const contexts = [...this.#contexts.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
      .map((context) => ({ name: context.name, text: render(context) })).filter((one) => one.text.length > 0)
    const system = [BASE_PROMPT, ...sections.map(({ text }) => text), ...contexts.map(({ text }) => text)].join('\n\n')
    return { system, context: contexts.map(({ text }) => text).join('\n\n'), sections: sections.map(({ name }) => name) }
  }
}

export type SystemPrompt = SystemPromptService
