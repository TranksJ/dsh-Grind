/**
 * 给一门课建自己的会话。独立版不再依赖宿主的工作区和预设，只向本地 Agent 运行时要一个新编号，
 * 并把学习者单独选的模型记在这个会话上。
 */
import { randomUUID } from 'node:crypto';
export class NoRoomError extends Error {
}
export async function openRoom(ctx, _workspaceId, own) {
    return openRoomAt(ctx, undefined, own);
}
export async function openRoomAt(ctx, _cwd, own) {
    const agents = ctx.get('agents');
    if (!agents)
        throw new NoRoomError('this host cannot give a course its own conversation');
    const { agent } = await agents.create({
        sessionId: `session-${randomUUID()}`,
        ...(own === undefined ? {} : { agentOptions: own }),
    });
    return String(agent.id);
}
//# sourceMappingURL=room.js.map