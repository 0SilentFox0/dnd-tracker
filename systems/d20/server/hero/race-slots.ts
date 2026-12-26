import type { Prisma } from '@prisma/client';

import { prisma } from '@/lib/server/systems/kit';
import { fromJson } from '@/lib/utils/common/records/json';
import {
    fullSpellSlots,
    type SpellSlots,
} from '@/systems/d20/rules/hero/spell-slots';
import type { SpellSlotProgression } from '@/types/content/races';

export const loadRaceProgression = (
    campaignId: string,
    race: string,
    db: Pick<Prisma.TransactionClient, 'race'> = prisma
) =>
    db.race.findFirst({
        where: { campaignId, name: race },
        select: { spellSlotProgression: true },
    });

export const raceProgression = (
    race: { spellSlotProgression: unknown } | null | undefined
): SpellSlotProgression[] | null =>
    Array.isArray(race?.spellSlotProgression)
        ? fromJson<SpellSlotProgression[]>(race.spellSlotProgression)
        : null;

/** Slots of a new hero without classes: the sent ones, else a full table of the race */
export async function startingSlots(
    campaignId: string,
    input: { level: number; race: string; spellSlots?: SpellSlots }
): Promise<SpellSlots> {
    if (input.spellSlots && Object.keys(input.spellSlots).length > 0)
        return input.spellSlots;

    const race = await loadRaceProgression(campaignId, input.race);

    return fullSpellSlots(input.level, raceProgression(race));
}
