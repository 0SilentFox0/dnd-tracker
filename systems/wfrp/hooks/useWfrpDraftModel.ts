import type { WfrpDraftStepId } from './draft-form-helpers';
import { STEP_ERRORS, VISIBLE_STEP_ERRORS } from './draft-form-helpers';
import { useStoryQuiz } from './useStoryQuiz';
import { useWfrpDraftCatalog } from './useWfrpDraftCatalog';
import { useWfrpDraftPicks } from './useWfrpDraftPicks';
import { useWfrpDraftPlan } from './useWfrpDraftPlan';
import { useWfrpDraftRolls } from './useWfrpDraftRolls';
import { useWfrpSpecies } from './useWfrpSpecies';

import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRollReveal } from '@/lib/hooks/characters';
import { useRuleSystem } from '@/lib/hooks/systems';
import type { Rng } from '@/lib/utils/common/rng';
import { CAREER_ROLLS } from '@/systems/wfrp/rules/creation';
import { editionOf } from '@/systems/wfrp/rules/edition';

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

    const campaignRules = useCampaignRules(campaignId).data;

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

    const draft = useWfrpDraftPicks({ canon: canonMode });

    const creation = system?.creation;

    const species = useWfrpSpecies({
        enabled: !!creation,
        profiles: catalog.profiles.data,
        races: catalog.races.data,
    });

    const profile = species.find((s) => s.race.id === draft.speciesId)?.profile;

    const story = useStoryQuiz({
        rng,
        reveal,
        appearance: profile?.appearance,
    });

    const talentCount =
        profile && profile.randomTalents.length ? profile.randomTalentCount : 0;

    const preview = useWfrpDraftPlan({
        picks: draft.picks,
        enabled: !identityOnly && !!creation,
        profile,
        rules,
        careerIds: catalog.careerIds,
        featIds: catalog.featIds,
        canon: canonCtx,
    });

    const errorsFor = (id: WfrpDraftStepId) =>
        preview && !preview.ok ? preview.errors.filter(STEP_ERRORS[id]) : [];

    const stepErrors = (id: WfrpDraftStepId) =>
        errorsFor(id).filter(
            (c) =>
                VISIBLE_STEP_ERRORS.has(c) &&
                (c !== 'CAREER_UNKNOWN' || !!draft.career.id)
        );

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
        errorsFor,
        stepErrors,
        rolls,
        canonCareer: canonCtx?.tier1[draft.career.id ?? ''],
    };
}

export type WfrpDraftModel = ReturnType<typeof useWfrpDraftModel>;
