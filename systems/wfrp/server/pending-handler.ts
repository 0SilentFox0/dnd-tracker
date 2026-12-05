import { randomUUID } from 'node:crypto';

import {
    grantCorruptionIn,
    prepare,
    saveSettled,
    withLockedCharacter,
} from './corruption-handler';

import {
    type CharacterGate,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { isRecord } from '@/lib/utils/common/is-record';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { GRANT_MAX } from '@/systems/wfrp/rules/corruption/constants';
import { purgeCorruption } from '@/systems/wfrp/rules/corruption/purge';
import { EMPTY_CORRUPTION } from '@/systems/wfrp/rules/corruption/types';
import { settlePendingAilments } from '@/systems/wfrp/rules/magic/pending-ailments';
import type { PendingSettleResult } from '@/systems/wfrp/rules/magic/pending-settle-result';
import { pendingOf } from '@/systems/wfrp/rules/magic/spell-state';

export async function settlePending(
    gate: CharacterGate
): Promise<PendingSettleResult> {
    prepare(gate);

    const { access, character } = gate;

    return withLockedCharacter(gate, async (tx, locked) => {
        const resources = isRecord(locked.resources) ? locked.resources : {};

        const pending = pendingOf(resources);

        const delta = pending.corruption ?? 0;

        const queue = pending.ailments ?? [];

        if (delta === 0 && queue.length === 0)
            return { corruption: 0, ailments: 0 };

        let characteristics = readCharacteristics(locked);

        if (delta > 0) {
            const granted = await grantCorruptionIn(gate, tx, locked, {
                points: Math.min(delta, GRANT_MAX),
                reason: 'battle',
            });

            characteristics = {
                ...characteristics,
                corruption: granted.corruption,
            };
        } else if (delta < 0)
            characteristics = {
                ...characteristics,
                corruption: purgeCorruption(
                    characteristics.corruption ?? EMPTY_CORRUPTION,
                    -delta
                ),
            };

        const downtime = characteristics.downtime ?? { ailments: [] };

        const ailments = settlePendingAilments(
            downtime.ailments,
            queue,
            randomUUID
        );

        const { wfrpPending: _done, ...rest } = resources;

        await saveSettled(
            tx,
            character.id,
            {
                ...characteristics,
                ...(queue.length > 0 && {
                    downtime: { ...downtime, ailments },
                }),
            },
            rest
        );

        if (delta < 0 || queue.length > 0)
            await writeCharacterLog(tx, [
                {
                    campaignId: access.campaign.id,
                    characterId: character.id,
                    actorUserId: access.userId,
                    kind: 'corruption',
                    data: {
                        reason: 'battle',
                        points: delta,
                        total: characteristics.corruption?.points ?? 0,
                        mutation: false,
                        ailments: queue.length,
                    },
                },
            ]);

        return { corruption: delta, ailments: queue.length };
    });
}
