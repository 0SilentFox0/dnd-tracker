import { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db';
import type { UpdateRaceInput } from '@/lib/schemas';
import { systemRaceRenames } from '@/lib/server/systems/lookup';
import { abilitiesJson } from '@/lib/utils/abilities/read';
import { toInputJson } from '@/lib/utils/common/records/json';

// characters.race and rows of some modules reference the race by name
export async function updateRaceCascade(
    campaignId: string,
    current: { id: string; name: string },
    data: UpdateRaceInput
) {
    const renamedTo = data.name !== current.name ? data.name : undefined;

    return prisma.$transaction(async (tx) => {
        const race = await tx.race.update({
            where: { id: current.id },
            data: {
                name: data.name,
                ...(data.icon !== undefined && { icon: data.icon }),
                ...(data.color !== undefined && { color: data.color }),
                availableSkills: data.availableSkills
                    ? (data.availableSkills as Prisma.InputJsonValue)
                    : undefined,
                disabledSkills: data.disabledSkills
                    ? (data.disabledSkills as Prisma.InputJsonValue)
                    : undefined,
                passiveAbility:
                    data.passiveAbility !== undefined
                        ? data.passiveAbility
                            ? (data.passiveAbility as Prisma.InputJsonValue)
                            : Prisma.JsonNull
                        : undefined,
                spellSlotProgression:
                    data.spellSlotProgression !== undefined
                        ? (data.spellSlotProgression as Prisma.InputJsonValue)
                        : undefined,
                abilities:
                    data.abilities !== undefined
                        ? abilitiesJson(data.abilities)
                        : undefined,
                ...(data.choices !== undefined && {
                    choices: toInputJson(data.choices),
                }),
            },
        });

        if (renamedTo !== undefined) {
            await tx.character.updateMany({
                where: {
                    campaignId,
                    race: { equals: current.name, mode: 'insensitive' },
                },
                data: { race: renamedTo },
            });

            const rename = { campaignId, from: current.name, to: renamedTo };

            for (const apply of systemRaceRenames()) await apply(tx, rename);
        }

        return race;
    });
}
