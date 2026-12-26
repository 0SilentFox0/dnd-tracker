import {
    type CharacterGate,
    ContentError,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type { PendingSettleResult } from '@/systems/wfrp/rules/pending-settle';
import {
    isPendingEmpty,
    mergePending,
    pendingOf,
} from '@/systems/wfrp/rules/spell-state';
import { wfrpServerExt } from '@/systems/wfrp/server/extensions';
import {
    assertActiveCharacter,
    saveSettled,
    withLockedCharacter,
} from '@/systems/wfrp/server/locked-character';

/** Each group settles its own part of the queue; a part nobody settles stays queued */
export async function settlePending(
    gate: CharacterGate
): Promise<PendingSettleResult> {
    const { access, character } = gate;

    const settlers =
        wfrpServerExt(access.campaign.rules).pendingSettlers ?? [];

    if (settlers.length === 0)
        throw new ContentError(WFRP_ERRORS.CORRUPTION_UNSUPPORTED, 409);

    assertActiveCharacter(gate);

    return withLockedCharacter(gate, async (tx, locked) => {
        const resources = isRecord(locked.resources) ? locked.resources : {};

        const pending = pendingOf(resources);

        const done: PendingSettleResult = { corruption: 0, ailments: 0 };

        if (isPendingEmpty(pending)) return done;

        let characteristics = readCharacteristics(locked);

        let left = pending;

        let log: Record<string, number> = {};

        for (const { key, settle } of settlers) {
            const part = await settle({
                gate,
                tx,
                locked,
                characteristics,
                pending: pending[key],
            });

            characteristics = part.characteristics;
            done[key] = part.settled;
            left = mergePending({ ...left, [key]: part.left }, {});
            log = { ...log, ...part.log };
        }

        const { wfrpPending: _done, ...rest } = resources;

        await saveSettled(
            tx,
            character.id,
            keepForeign(locked.characteristics, characteristics),
            isPendingEmpty(left) ? rest : { ...rest, wfrpPending: left }
        );

        // gained corruption is logged by the grant itself
        if (done.corruption < 0 || done.ailments > 0)
            await writeCharacterLog(tx, [
                {
                    campaignId: access.campaign.id,
                    characterId: character.id,
                    actorUserId: access.userId,
                    kind: 'corruption',
                    data: {
                        ...log,
                        settle: true,
                        purged: Math.max(0, -done.corruption),
                        ailments: done.ailments,
                    },
                },
            ]);

        return done;
    });
}
