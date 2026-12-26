import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import {
    BATTLE_COMMANDS,
    BATTLE_READS,
} from '@/lib/server/assistant/actions/battle-actions';
import { requireDmMember } from '@/lib/server/battles/guards';
import { defaultPipelineDeps } from '@/lib/server/battles/pipeline-deps';
import { ContentError } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { needFailure } from '@/lib/utils/api/access/need';

export const isCommand = (op: string) =>
    (BATTLE_COMMANDS as readonly string[]).includes(op);

export const isRead = (op: string) =>
    (BATTLE_READS as readonly string[]).includes(op);

export function assertScope(actor: Actor, write: boolean) {
    const failure = needFailure(actor, {
        access: 'dm',
        scope: write ? 'battles:write' : 'battles:read',
    });

    if (failure) throw new ContentError(failure, 403);
}

export async function liveAccess(actor: Actor, write: boolean) {
    assertScope(actor, write);
    await requireDmMember(prisma, actor);
}

/** loadBattle already derives membership and role, so the separate member query only runs when the battle is missing. */
export async function loadDmBattle(actor: Actor, battleId: string) {
    const loaded = await defaultPipelineDeps.loadBattle({
        campaignId: actor.campaignId,
        battleId,
        userId: actor.userId,
    });

    if (!loaded) {
        await requireDmMember(prisma, actor);
        throw new ContentError(API_ERRORS.BATTLE_NOT_FOUND, 404);
    }

    if (!loaded.isMember || !loaded.isDM)
        throw new ContentError(API_ERRORS.DM_ONLY, 403);

    return loaded;
}
