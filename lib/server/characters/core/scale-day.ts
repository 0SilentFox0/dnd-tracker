import type { Prisma } from '@prisma/client';

import { writeRested } from './write-rested';

import { BattleStatus, ParticipantSourceType } from '@/lib/constants/battle';
import { CharacterStatus } from '@/lib/constants/characters';
import { lockCharacters } from '@/lib/server/characters/lock';
import {
    keptScales,
    recoverScales,
} from '@/lib/utils/characters/resources/scales';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CharacterResources } from '@/types/characters/state';

export const hasDayScale = (rules: Pick<Ruleset, 'scales'>) =>
    keptScales(rules).some((s) => s.recovery.some((r) => r.on === 'day'));

/** The days the clock crossed, for every hero of the campaign outside an active battle */
export async function recoverScaleDays(
    tx: Prisma.TransactionClient,
    campaignId: string,
    rules: Pick<Ruleset, 'scales'>,
    days: number
): Promise<{ id: string; resources: CharacterResources }[]> {
    if (days <= 0 || !hasDayScale(rules)) return [];

    const [heroes, fighting] = await Promise.all([
        tx.character.findMany({
            where: { campaignId, status: CharacterStatus.ACTIVE },
            select: { id: true },
        }),
        tx.battleParticipant.findMany({
            where: {
                sourceType: ParticipantSourceType.CHARACTER,
                battle: { campaignId, status: BattleStatus.ACTIVE },
            },
            select: { sourceId: true },
        }),
    ]);

    const busy = new Set(fighting.map((p) => p.sourceId));

    const locked = await lockCharacters(
        tx,
        heroes.flatMap((h) => (busy.has(h.id) ? [] : [h.id])),
        campaignId
    );

    const changed = [...locked.values()].flatMap((row) => {
        const resources = recoverScales(
            row.resources,
            rules,
            'day',
            days,
            row.characteristics
        );

        return resources === row.resources ? [] : [{ id: row.id, resources }];
    });

    if (changed.length) await writeRested(tx, campaignId, changed);

    return changed;
}
