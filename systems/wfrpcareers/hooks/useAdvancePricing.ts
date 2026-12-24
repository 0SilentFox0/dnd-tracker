'use client';

import { useTranslations } from 'next-intl';

import { useCareers } from './useCareers';

import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useCharacter } from '@/lib/hooks/characters';
import { useFeats } from '@/lib/hooks/feats';
import {
    advancementFor,
    availableXp,
    careerPrice,
    purchaseExcluded,
    purchaseModsOf,
    talentFlagsOf,
} from '@/systems/wfrp/rules/advancement';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { editionOf } from '@/systems/wfrp/rules/edition';

type Kind = 'characteristic' | 'skill' | 'talent';

export interface AdvancePrice {
    cost: number | null;
    outOfCareer: number | null;
    limitLabel?: string;
}

/** Everything the advancement tab needs to show: prices with talent mods applied, and which buys the server would refuse as EXCLUDED */
export function useAdvancePricing(campaignId: string, characterId: string) {
    const t = useTranslations('wfrpAdvancement.ui');

    const character = useCharacter(campaignId, characterId);

    const rules = useCampaignRules(campaignId);

    const feats = useFeats(campaignId);

    const careers = useCareers(campaignId);

    if (!character.data || !rules.data || !feats.data || !careers.data)
        return undefined;

    const edition = editionOf(rules.data);

    const advancement = advancementFor(rules.data.advancement, edition);

    const c = readCharacteristics(character.data);

    const career = c.career;

    const tiers = career
        ? careers.data.find((row) => row.id === career.careerId)?.tiers
        : undefined;

    const ctx = career && tiers ? { state: career, tiers } : undefined;

    const featsById = new Map(feats.data.map((f) => [f.id, f]));

    const mods = purchaseModsOf(c.talents, featsById, c.skillAdvances);

    const price = (
        kind: Kind,
        key: string,
        base: number | null,
        abilities?: unknown
    ): AdvancePrice => {
        if (base === null) return { cost: null, outOfCareer: null };

        if (purchaseExcluded(mods, kind, key, talentFlagsOf(abilities)))
            return {
                cost: null,
                outOfCareer: null,
                limitLabel: t('excluded'),
            };

        return careerPrice(ctx, advancement, kind, key, base, mods);
    };

    return {
        c,
        current: foldCharacteristics(c, rules.data),
        feats: feats.data,
        featsById,
        edition,
        advancement,
        career,
        available: availableXp(character.data.experience ?? 0, c),
        price,
    };
}
