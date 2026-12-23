import type { Prisma } from '@prisma/client';

import { getCachedBackgrounds } from '@/lib/cache/reference-data';
import { ParticipantSide } from '@/lib/constants/battle';
import { buildCampaignContextForStart } from '@/lib/server/battles/mutations/start/start-build-context';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { toBackgroundData } from '@/lib/utils/backgrounds/row';
import { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { selectionNeedsFeats } from '@/lib/utils/characters/choices/selections';
import type { RestAbilityMember } from '@/lib/utils/characters/resources/rest-abilities';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { GameClassData } from '@/types/classes';

type HeroRow = Prisma.CharacterGetPayload<{ include: { inventory: true } }>;

export interface RestingParty {
    members: Omit<RestAbilityMember, 'resources'>[];
    classesById: Record<string, GameClassData>;
}

/** Feats and backgrounds of the whole party at once: without them every hero loads both tables. */
async function sharedPicks(
    campaignId: string,
    rows: HeroRow[],
    context: CampaignSpellContext
): Promise<Pick<CampaignSpellContext, 'featsById' | 'backgroundsById'>> {
    const { advancement } = ruleSystemOf(context.rules);

    const needsFeats = rows.some(
        (row) =>
            selectionNeedsFeats(choicesStateOf(row), true) ||
            Object.keys(advancement?.talentsOf(row) ?? {}).length > 0
    );

    const backgrounds = rows.some((row) => row.backgroundId)
        ? await getCachedBackgrounds(campaignId)
        : [];

    return {
        featsById: await loadFeatsById(campaignId, needsFeats),
        backgroundsById: Object.fromEntries(
            backgrounds.map((row) => [row.id, toBackgroundData(row)])
        ),
    };
}

/** One context for the whole party: a campaign write reads reference tables past the cache, and per hero they are megabytes. */
export async function buildRestingParty(
    campaignId: string,
    rows: HeroRow[]
): Promise<RestingParty> {
    const { campaignContext: base } = await buildCampaignContextForStart(
        campaignId,
        rows,
        []
    );

    if (!base) return { members: [], classesById: {} };

    const context = {
        ...base,
        ...(await sharedPicks(campaignId, rows, base)),
    };

    const members = await Promise.all(
        rows.map(async (row) => {
            const built = await createBattleParticipantFromCharacter(
                row,
                '',
                ParticipantSide.ALLY,
                undefined,
                context
            );

            const [participant] = applyBakedAuras(
                [built],
                new Set([built.basicInfo.id])
            );

            return { participant, maxHp: participant.combatStats.maxHp };
        })
    );

    return { members, classesById: context.classesById ?? {} };
}
