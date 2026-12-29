import { ParticipantSide } from '@/lib/constants/battle';
import { ACTIVE_CHARACTER } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { buildCampaignContextForStart } from '@/lib/server/battles/mutations/start/start-build-context';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { type Ruleset } from '@/lib/utils/rules';
import { withoutMechanics } from '@/lib/utils/rules/mechanics/without-mechanics';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withColumnView } from '@/lib/utils/rules/systems/columns/column-view';

/** Same participants as at battle start, from one context load (no per-character queries). */
export async function loadCharacterBalanceStats(
    campaignId: string,
    characterIds: string[] | undefined,
    rules: Ruleset
) {
    const system = ruleSystemOf(rules);

    const { balance } = systemServerOf(rules);

    if (!balance) return [];

    const characters = (
        await prisma.character.findMany({
            where: {
                campaignId,
                ...ACTIVE_CHARACTER,
                ...(characterIds && { id: { in: characterIds } }),
            },
            include: { inventory: true },
        })
    ).map((row) => withColumnView(row, system));

    if (characters.length === 0) return [];

    const { campaignContext: context } = await buildCampaignContextForStart(
        campaignId,
        characters,
        []
    );

    if (!context) return [];

    return heroPowerStats(characters, context, rules);
}

export async function heroPowerStats(
    characters: CharacterFromPrisma[],
    context: CampaignSpellContext,
    rules: Ruleset
) {
    const { balance } = systemServerOf(rules);

    if (!balance) return [];

    const campaignContext = {
        ...context,
        rules: withoutMechanics(context.rules ?? rules),
    };

    return Promise.all(
        characters.map(async (character) => {
            const built = await createBattleParticipantFromCharacter(
                character,
                '',
                ParticipantSide.ALLY,
                undefined,
                campaignContext
            );

            return {
                character,
                ...balance.heroPower({
                    built,
                    rules,
                    character: { race: character.race, row: character },
                    campaignContext,
                }),
            };
        })
    );
}
