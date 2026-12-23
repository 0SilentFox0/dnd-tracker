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
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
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

        const applied = Math.min(delta, GRANT_MAX);

        const remainder = delta > 0 ? delta - applied : 0;

        if (delta > 0) {
            const granted = await grantCorruptionIn(gate, tx, locked, {
                points: applied,
                reason: '',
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

        const left = remainder > 0 ? { corruption: remainder } : undefined;

        await saveSettled(
            tx,
            character.id,
            keepForeign(locked.characteristics, {
                ...characteristics,
                ...(queue.length > 0 && {
                    downtime: { ...downtime, ailments },
                }),
            }),
            left ? { ...rest, wfrpPending: left } : rest
        );

        if (delta < 0 || queue.length > 0)
            await writeCharacterLog(tx, [
                {
                    campaignId: access.campaign.id,
                    characterId: character.id,
                    actorUserId: access.userId,
                    kind: 'corruption',
                    data: {
                        settle: true,
                        purged: delta < 0 ? -delta : 0,
                        total: characteristics.corruption?.points ?? 0,
                        ailments: queue.length,
                    },
                },
            ]);

        return {
            corruption: delta > 0 ? applied : delta,
            ailments: queue.length,
        };
    });
}
