/**
 * 给一门课建自己的会话。独立版不再依赖宿主的工作区和预设，只向本地 Agent 运行时要一个新编号，
 * 并把学习者单独选的模型记在这个会话上。
 */
import { randomUUID } from 'node:crypto'

import type { Context } from './runtime/context.js'
import type { ModelPick } from '../model/own-model.js'

export class NoRoomError extends Error {}

export async function openRoom(ctx: Context, _workspaceId: string, own?: ModelPick): Promise<string> {
  return openRoomAt(ctx, undefined, own)
}

export async function openRoomAt(ctx: Context, _cwd: string | undefined, own?: ModelPick): Promise<string> {
  const agents = ctx.get('agents') as {
    create(options: { sessionId: string; agentOptions?: ModelPick | undefined }): Promise<{ agent: { id: string } }>
  } | undefined
  if (!agents) throw new NoRoomError('this host cannot give a course its own conversation')
  const { agent } = await agents.create({
    sessionId: `session-${randomUUID()}`,
    ...(own === undefined ? {} : { agentOptions: own }),
  })
  return String(agent.id)
}
