import 'server-only';
import { prisma } from '@/lib/db';
import { campaignAbilities } from '@/lib/server/campaigns/rules/campaign-abilities';
import { loadSheetCharacter } from '@/lib/server/characters/core/read/sheet-handler';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import {
    type MagicAbilityUse,
    magicUsesOf,
} from '@/lib/utils/rules/magic-layers/conflicts';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { MagicFacts } from '@/types/campaign/campaigns';

/** Heroes looked through for one that has spell slots */
const EXAMPLE_TRIES = 3;

async function abilityUses(campaignId: string): Promise<MagicAbilityUse[]> {
    // units are left out: a creature does not pay by the layers
    const owned = await campaignAbilities(campaignId);

    return owned.flatMap(({ name, ability }) => {
        const uses = magicUsesOf(ability);

        return uses.length ? [{ name: ability.name || name, uses }] : [];
    });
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

    const load = async (id: string) => {
        const character = await loadSheetCharacter(id);

        if (!character) return undefined;

        const { participant } = await buildCharacterParticipant(character, {
            maxLevel: campaign.maxLevel,
            rules: { ...rules, magicLayers: MAGIC_LAYERS_DEFAULTS },
        });

        return participant;
    };

    const built = new Map<string, ReturnType<typeof load>>();

    const build = (id: string) => {
        const known = built.get(id) ?? load(id);

        built.set(id, known);

        return known;
    };

    // beside the search for the example, and built once when it is one of those
    const weakestHero = weakest[0] && build(weakest[0].id);

    // a base that prices by weights has no slots to look for
    const weighed = !!ruleSystemOf(rules).magic.spellWeight;

    let hero: MagicFacts['hero'];

    let spellless: MagicFacts['hero'];

    const hp: number[] = [];

    for (const { id } of strongest) {
        const participant = await build(id);

        if (!participant) continue;

        hp.push(participant.combatStats.maxHp);

        const { knownSpells, spellSlots } = participant.spellcasting;

        if (
            weighed
                ? knownSpells.length > 0
                : Object.keys(spellSlots).length > 0
        ) {
            hero = participant;
            break;
        }

        if (weighed) spellless ??= participant;
    }

    hero ??= spellless;

    // max HP is never stored, so the hero of the lowest level stands for the weakest
    const frail = await weakestHero;

    if (frail) hp.push(frail.combatStats.maxHp);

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
