import type { Prisma } from '@prisma/client';

import { ParticipantSide } from '@/lib/constants/battle';
import { buildCampaignContextForStart } from '@/lib/server/battles/mutations/start/start-build-context';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { loadFeatsById } from '@/lib/utils/battle/participant/sources/load-feats';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import type { RestAbilityMember } from '@/lib/utils/characters/resources/rest-abilities';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { HeroClassRow } from '@/types/characters/hero-classes';

type HeroRow = Prisma.CharacterGetPayload<{ include: { inventory: true } }>;

export interface RestingParty {
    members: Omit<RestAbilityMember, 'resources'>[];
    classesById: Record<string, HeroClassRow>;
}

/** Feats of the whole party at once: without them every hero loads the table. */
function sharedFeats(
    campaignId: string,
    rows: HeroRow[],
    context: CampaignSpellContext
) {
    const { advancement, heroBuild } = ruleSystemOf(context.rules);

    const needsFeats = rows.some(
        (row) =>
            !!heroBuild?.readsFeats(row) ||
            Object.keys(advancement?.talentsOf(row) ?? {}).length > 0
    );

    return loadFeatsById(campaignId, needsFeats);
}

/** One context for the whole party: a campaign write reads reference tables past the cache, and per hero they are megabytes. */
export async function buildRestingParty(
    campaignId: string,
    rows: HeroRow[],
    rules?: Ruleset
): Promise<RestingParty> {
    const { campaignContext: base } = await buildCampaignContextForStart(
        campaignId,
        rows,
        [],
        { rules }
    );

    if (!base) return { members: [], classesById: {} };

    const context = {
        ...base,
        featsById: await sharedFeats(campaignId, rows, base),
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
