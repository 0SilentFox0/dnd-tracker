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

const LEVEL_ORDER = ['desc', 'asc'] as const;

/** Heroes as they are with their slots, whatever pays for spells now */
async function heroFacts(
    campaignId: string,
    rules: Ruleset
): Promise<Pick<MagicFacts, 'hero' | 'lowestMaxHp'>> {
    const [campaign, strongest, weakest] = await Promise.all([
        prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { maxLevel: true },
        }),
        ...LEVEL_ORDER.map((level) =>
            prisma.character.findMany({
                where: { campaignId },
                orderBy: [{ level }, { createdAt: 'asc' }],
                take: level === 'desc' ? EXAMPLE_TRIES : 1,
                select: { id: true },
            })
        ),
    ]);

    const build = async (id: string) => {
        const character = await loadSheetCharacter(id);

        if (!character) return undefined;

        const { participant } = await buildCharacterParticipant(character, {
            maxLevel: campaign.maxLevel,
            rules: { ...rules, magicLayers: MAGIC_LAYERS_DEFAULTS },
        });

        return participant;
    };

    let hero: MagicFacts['hero'];

    const hp: number[] = [];

    for (const { id } of strongest) {
        const participant = await build(id);

        if (!participant) continue;

        hp.push(participant.combatStats.maxHp);

        if (Object.keys(participant.spellcasting.spellSlots).length > 0) {
            hero = participant;
            break;
        }
    }

    // max HP is never stored, so the hero of the lowest level stands for the weakest
    for (const { id } of weakest.filter(
        (row) => !strongest.some((seen) => seen.id === row.id)
    )) {
        const participant = await build(id);

        if (participant) hp.push(participant.combatStats.maxHp);
    }

    return {
        ...(hp.length > 0 && { lowestMaxHp: Math.min(...hp) }),
        ...(hero && { hero }),
    };
}

export async function readMagicFacts(
    campaignId: string,
    rules: Ruleset
): Promise<MagicFacts> {
    const [abilities, heroes] = await Promise.all([
        abilityUses(campaignId),
        heroFacts(campaignId, rules),
    ]);

    return { abilities, ...heroes };
}
