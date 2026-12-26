import type { Prisma } from '@prisma/client';

import { ParticipantSide } from '@/lib/constants/battle';
import { buildCampaignContextForStart } from '@/lib/server/battles/mutations/start/start-build-context';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { sheetInitiative } from '@/lib/utils/battle/turn/initiative/initiative';
import type { CharacterListItem } from '@/types/characters';

type FullRow = Prisma.CharacterGetPayload<{ include: { inventory: true } }>;

export type BakedStats = Required<
    Pick<CharacterListItem, 'maxHp' | 'armorClass' | 'sheetInitiative'>
> & {
    /** For the dashboard card; the list does not send it */
    speed?: number;
};

/** Max HP, AC, speed and initiative as the battle/sheet show them (race, class and item abilities included); a hero that fails to build is left out. */
export async function bakedStatsFor(
    campaignId: string,
    rows: FullRow[]
): Promise<Map<string, BakedStats>> {
    const result = new Map<string, BakedStats>();

    if (rows.length === 0) return result;

    const { campaignContext } = await buildCampaignContextForStart(
        campaignId,
        rows,
        []
    );

    if (!campaignContext) return result;

    for (const row of rows) {
        try {
            const built = await createBattleParticipantFromCharacter(
                row,
                '',
                ParticipantSide.ALLY,
                undefined,
                campaignContext
            );

            const [participant] = applyBakedAuras(
                [built],
                new Set([built.basicInfo.id])
            );

            result.set(row.id, {
                maxHp: participant.combatStats.maxHp,
                armorClass: getEffectiveArmorClass(participant),
                speed: participant.combatStats.speed,
                sheetInitiative: sheetInitiative(
                    participant,
                    campaignContext.rules
                ),
            });
        } catch (error) {
            console.error('baked stats failed', row.id, error);
        }
    }

    return result;
}
