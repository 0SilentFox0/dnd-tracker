import { useStoryAppearance } from './useStoryAppearance';
import { useWfrpDraftCatalog } from './useWfrpDraftCatalog';
import { useWfrpDraftPicks } from './useWfrpDraftPicks';
import { useWfrpDraftPlan } from './useWfrpDraftPlan';
import { useWfrpDraftRolls } from './useWfrpDraftRolls';
import { useWfrpSpecies } from './useWfrpSpecies';

import {
    useCampaignRules,
    useRollReveal,
    useRuleSystem,
    useStoryQuiz,
} from '@/lib/hooks/systems-kit';
import type { Rng } from '@/lib/utils/common/rng';
import { editionOf } from '@/systems/wfrp/rules/public';
import { CAREER_ROLLS } from '@/systems/wfrpcreation/rules';

export function useWfrpDraftModel({
    campaignId,
    identityOnly,
    rng,
}: {
    campaignId: string;
    identityOnly: boolean;
    rng: Rng;
}) {
    const { system } = useRuleSystem({ campaignId });

    const rulesQuery = useCampaignRules(campaignId);

    const campaignRules = rulesQuery.data;

    const rules = campaignRules?.advancement;

    const edition = editionOf(campaignRules);

    const canonMode = edition.creationMode === 'canon5e';

    const catalog = useWfrpDraftCatalog({
        campaignId,
        canonMode,
        advanceStep: edition.advanceStep,
    });

    const { careerName, featName, canonCtx } = catalog;

    const reveal = useRollReveal<string>();

    const creation = system?.creation;

    const species = useWfrpSpecies({
        enabled: !!creation,
        profiles: catalog.profiles.data,
        races: catalog.races.data,
    });

    const draft = useWfrpDraftPicks({
        canon: canonMode,
        firstSpeciesId: identityOnly ? undefined : species[0]?.race.id,
    });

    const profile = species.find((s) => s.race.id === draft.speciesId)?.profile;

    const appearance = useStoryAppearance(profile?.appearance, rng);

    const story = useStoryQuiz({
        rng,
        reveal,
        appearance,
    });

    const talentCount =
        profile && profile.randomTalents.length ? profile.randomTalentCount : 0;

    // the edition decides which steps there are, so the rules load with the catalogue
    const queries = [
        catalog.races,
        catalog.profiles,
        rulesQuery,
        catalog.careers,
        catalog.feats,
    ];

    const failed = queries.filter((q) => q.isLoadingError);

    const preview = useWfrpDraftPlan({
        picks: draft.picks,
        enabled: !identityOnly && !!creation,
        profile,
        rules,
        careerIds: catalog.careerIds,
        featIds: catalog.featIds,
        canon: canonCtx,
    });

    const rolls = useWfrpDraftRolls({
        rng,
        reveal,
        profile,
        enabled: !!creation,
        careerRollCount: CAREER_ROLLS[edition.creationMode],
        names: { career: careerName, feat: featName },
        career: {
            mode: draft.career.mode,
            rolls: draft.career.rolls,
            setRolls: draft.career.setRolls,
            setId: draft.career.setId,
        },
        stats: {
            rolls: draft.stats.rolls,
            setRolls: draft.stats.setRolls,
            setArranged: draft.stats.setArranged,
        },
        talents: { rolled: draft.talents.rolled, set: draft.talents.set },
    });

    return {
        rules,
        edition,
        canonMode,
        catalog,
        reveal,
        draft,
        species,
        profile,
        story,
        talentCount,
        preview,
        rolls,
        load: {
            isPending: queries.some((q) => q.isPending),
            error: failed[0]?.error,
            retry: () => failed.forEach((q) => void q.refetch()),
        },
        canonCareer: canonCtx?.tier1[draft.career.id ?? ''],
    };
}

export type WfrpDraftModel = ReturnType<typeof useWfrpDraftModel>;
