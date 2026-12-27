import 'server-only';
import { prisma } from '@/lib/db';
import { loadSheetCharacter } from '@/lib/server/characters/core/read/sheet-handler';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { systemContent } from '@/lib/server/systems/registry';
import {
    type OwnerKind,
    readAbilities,
} from '@/lib/utils/abilities/read';
import {
    type MagicAbilityUse,
    magicUsesOf,
} from '@/lib/utils/rules/magic-layers/conflicts';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { MagicFacts } from '@/types/campaign/campaigns';

/** Heroes looked through for one that has spell slots */
const EXAMPLE_TRIES = 3;

async function abilityUses(campaignId: string): Promise<MagicAbilityUse[]> {
    const where = { campaignId };

    const select = { id: true, name: true, abilities: true } as const;

    // units are left out: a creature does not pay by the layers
    const groups = await Promise.all([
        prisma.race
            .findMany({ where, select })
            .then((rows) => ({ kind: 'race', rows })),
        prisma.artifact
            .findMany({ where, select })
            .then((rows) => ({ kind: 'artifact', rows })),
        prisma.feat
            .findMany({ where, select })
            .then((rows) => ({ kind: 'feat', rows })),
        ...Object.entries(systemContent('abilityOwners')).map(
            async ([kind, owner]) => ({
                kind,
                rows: await owner.loadAll(where),
            })
        ),
    ]);

    return groups.flatMap(({ kind, rows }) =>
        rows.flatMap((row) =>
            readAbilities(kind as OwnerKind, row).abilities.flatMap(
                (ability) => {
                    const uses = magicUsesOf(ability);

                    return uses.length
                        ? [{ name: ability.name || row.name, uses }]
                        : [];
                }
            )
        )
    );
}

/** The hero as they are with their slots, whatever pays for spells now */
async function exampleHero(
    campaignId: string,
    rules: Ruleset
): Promise<MagicFacts['hero']> {
    const [campaign, heroes] = await Promise.all([
        prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { maxLevel: true },
        }),
        prisma.character.findMany({
            where: { campaignId },
            orderBy: [{ level: 'desc' }, { createdAt: 'asc' }],
            take: EXAMPLE_TRIES,
            select: { id: true },
        }),
    ]);

    for (const { id } of heroes) {
        const character = await loadSheetCharacter(id);

        if (!character) continue;

        const { participant } = await buildCharacterParticipant(character, {
            maxLevel: campaign.maxLevel,
            rules: { ...rules, magicLayers: MAGIC_LAYERS_DEFAULTS },
        });

        if (Object.keys(participant.spellcasting.spellSlots).length > 0)
            return participant;
    }

    return undefined;
}

export async function readMagicFacts(
    campaignId: string,
    rules: Ruleset
): Promise<MagicFacts> {
    const [abilities, hp, hero] = await Promise.all([
        abilityUses(campaignId),
        prisma.character.aggregate({
            where: { campaignId },
            _min: { maxHp: true },
        }),
        exampleHero(campaignId, rules),
    ]);

    return {
        abilities,
        ...(hp._min.maxHp !== null && { lowestMaxHp: hp._min.maxHp }),
        ...(hero && { hero }),
    };
}
