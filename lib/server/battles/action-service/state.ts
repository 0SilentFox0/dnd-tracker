import { assertScope, isCommand, isRead, loadDmBattle } from './access';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { type BattleActionInput } from '@/lib/server/assistant/actions/battle-actions';
import { contentSnapshot } from '@/lib/server/assistant/actions/content/snapshot';
import { loadAudioLibrary } from '@/lib/server/audio/track-store';
import { requireDmMember } from '@/lib/server/battles/guards';
import { recordSchemas } from '@/lib/server/battles/record/schemas';
import { battleRecord } from '@/lib/server/battles/record/service';
import { ContentError } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

export async function state(
    actor: Actor,
    operation: string,
    value: BattleActionInput
) {
    assertScope(actor, !isRead(operation));

    const known =
        isCommand(operation) || operation in recordSchemas || isRead(operation);

    if (
        !known ||
        operation === 'create' ||
        operation === 'clear-history' ||
        !value.battleId
    )
        await requireDmMember(prisma, actor);

    if (!known)
        throw new ContentError(API_ERRORS.BATTLE_UNKNOWN_OPERATION, 404);

    if (operation === 'create') {
        return {
            version: 0,
            row: null,
            loaded: null,
            fingerprint: requestDigest(await contentSnapshot(actor)),
            rows: [],
        };
    }

    if (operation === 'clear-history') {
        const rows = await prisma.battleScene.findMany({
            where: { campaignId: actor.campaignId },
            orderBy: { id: 'asc' },
            omit: { settlement: true },
        });

        return {
            version: 0,
            row: null,
            loaded: null,
            fingerprint: requestDigest(rows),
            rows,
        };
    }

    if (!value.battleId)
        throw new ContentError(API_ERRORS.BATTLE_ID_REQUIRED, 400);

    const loaded = await loadDmBattle(actor, value.battleId);

    const row = await battleRecord(actor.campaignId, value.battleId);

    // Character/unit/spell changes can alter start/refresh/attack outcomes without changing battle.version; contentSnapshot stamps/digests cover them once.
    return {
        version: loaded.scene.version,
        row,
        loaded,
        rows: [row],
        fingerprint: requestDigest({
            row,
            loaded,
            references: await contentSnapshot(actor),
            audioLibrary:
                operation === 'audio'
                    ? await loadAudioLibrary(actor.campaignId)
                    : null,
        }),
    };
}
