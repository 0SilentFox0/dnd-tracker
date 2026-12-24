import { loadFeatsById } from '@/lib/server/systems/kit';
import { WFRP_ADVANCEMENT } from '@/systems/wfrp/rules/advancement';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type { Ability } from '@/types/abilities';
import type { FeatData } from '@/types/choices';

export const loadTalentFeats = (
    campaignId: string,
    heroes: readonly Pick<Characteristics, 'talents'>[]
): Promise<Record<string, FeatData>> =>
    loadFeatsById(
        campaignId,
        heroes.some((h) => Object.keys(h.talents).length > 0)
    );

export const talentAbilitiesOf = (
    c: Pick<Characteristics, 'talents'>,
    featsById: Record<string, FeatData>
): Ability[] =>
    WFRP_ADVANCEMENT.talentGroups(c.talents, featsById).flatMap(
        (g) => g.abilities
    );
