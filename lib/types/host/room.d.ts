import type { Context } from './runtime/context.js';
import type { ModelPick } from '../model/own-model.js';
export declare class NoRoomError extends Error {
}
export declare function openRoom(ctx: Context, _workspaceId: string, own?: ModelPick): Promise<string>;
export declare function openRoomAt(ctx: Context, _cwd: string | undefined, own?: ModelPick): Promise<string>;
//# sourceMappingURL=room.d.ts.map