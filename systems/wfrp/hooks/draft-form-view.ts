import { careerPickValid, type WfrpDraftStepId } from './draft-form-helpers';
import type { WfrpDraftModel } from './useWfrpDraftModel';
import type { useWfrpDraftPicks } from './useWfrpDraftPicks';
import type { useWfrpSpecies } from './useWfrpSpecies';

import { FREE_POINT_MAX } from '@/systems/wfrp/rules/advancement/rules';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '@/systems/wfrp/rules/characteristics/keys';
import {
    CANON_FREE_POINT_MAX,
    type CanonCtx,
    DISTRIBUTION_CAP,
} from '@/systems/wfrp/rules/creation';

type Draft = ReturnType<typeof useWfrpDraftPicks>;

type Profile = ReturnType<typeof useWfrpSpecies>[number]['profile'] | undefined;

export function buildCanonView({
    step,
    draft,
    profile,
    canonCareer,
    featName,
}: {
    step: number;
    draft: Draft;
    profile: Profile;
    canonCareer: CanonCtx['tier1'][string] | undefined;
    featName: (id: string) => string;
}) {
    return {
        step,
        speciesRolled: draft.canon.speciesRolled,
        setSpeciesRolled: draft.canon.setSpeciesRolled,
        speciesSkills: {
            count: profile?.skillPicks?.count ?? 0,
            options: profile?.skillPicks?.options ?? [],
            languages: profile?.languages ?? [],
            picked: draft.canon.speciesSkills,
            toggle: draft.canon.toggleSpeciesSkill,
        },
        speciesTalents: {
            groups: profile?.talentChoices ?? [],
            picked: draft.canon.speciesTalents,
            set: draft.canon.setSpeciesTalent,
            names: featName,
        },
        careerSkills: {
            options: canonCareer?.skills ?? [],
            counts: draft.canon.skills,
            step: draft.canon.stepSkill,
        },
        careerTalent: {
            options: canonCareer?.talents ?? [],
            picked: draft.canon.talent,
            set: draft.canon.setTalent,
        },
        trappings: canonCareer?.trappings ?? [],
        distribution: {
            keys: (canonCareer?.characteristics ?? []).filter(
                (k): k is CharacteristicKey =>
                    (CHARACTERISTIC_KEYS as readonly string[]).includes(k)
            ),
            values: draft.canon.distribution,
            step: draft.canon.stepBonus,
            cap: DISTRIBUTION_CAP[draft.stats.mode],
        },
        fateBonus:
            draft.canon.speciesRolled &&
            draft.career.mode === 'rolled' &&
            draft.stats.mode === 'rolled',
    };
}

export function buildCareerView<All>({
    draft,
    profile,
    roll,
    all,
}: {
    draft: Draft;
    profile: Profile;
    roll: () => void;
    all: All;
}) {
    return {
        mode: draft.career.mode,
        setMode: draft.career.setMode,
        rolls: draft.career.rolls,
        roll,
        careerId: draft.career.id,
        pick: draft.career.setId,
        table: profile?.careerTable ?? [],
        all,
    };
}

export function buildStatsView({
    draft,
    roll,
    budget,
    canonMode,
}: {
    draft: Draft;
    roll: () => void;
    budget: number;
    canonMode: boolean;
}) {
    return {
        mode: draft.stats.mode,
        setMode: draft.stats.setMode,
        rolls: draft.stats.rolls,
        roll,
        arranged: draft.stats.arranged,
        swap: draft.stats.swap,
        points: draft.stats.points,
        setPoint: draft.stats.setPoint,
        budget,
        freeMax: canonMode ? CANON_FREE_POINT_MAX : FREE_POINT_MAX,
    };
}

export function stepValidity({
    draft,
    profile,
    preview,
    canonMode,
    talentCount,
    errorsFor,
    identityOnly,
    identityValid,
    ownerOk,
}: {
    draft: Draft;
    profile: Profile;
    preview: { ok: boolean } | undefined | null;
    canonMode: boolean;
    talentCount: number;
    errorsFor: (id: WfrpDraftStepId) => unknown[];
    identityOnly: boolean;
    identityValid: boolean;
    ownerOk: boolean;
}): Record<WfrpDraftStepId, boolean> {
    return {
        species: !!profile && (!canonMode || errorsFor('species').length === 0),
        career:
            !!draft.career.id &&
            errorsFor('career').length === 0 &&
            careerPickValid(
                draft.career.mode,
                draft.career.id,
                draft.career.rolls
            ),
        stats: !!preview && errorsFor('stats').length === 0,
        talents:
            !!preview &&
            errorsFor('talents').length === 0 &&
            draft.talents.rolled.length === talentCount,
        story: true,
        identity:
            identityValid &&
            (identityOnly || (!!preview && preview.ok)) &&
            ownerOk,
    };
}

export function buildDraftSections(m: WfrpDraftModel, loading: boolean) {
    const { draft, profile, reveal, rolls, catalog } = m;

    return {
        species: {
            data: m.species,
            selected: draft.speciesId,
            select: draft.selectSpecies,
            loading,
        },
        career: buildCareerView({
            draft,
            profile,
            roll: rolls.careerRoll,
            all: catalog.careers.data ?? [],
        }),
        stats: buildStatsView({
            draft,
            roll: rolls.statsRoll,
            budget: m.rules?.creation.freeBudget ?? 0,
            canonMode: m.canonMode,
        }),
        talents: {
            fixed: profile?.talents ?? [],
            count: m.talentCount,
            rolled: draft.talents.rolled,
            roll: rolls.talentsRoll,
            names: catalog.featName,
        },
        canon: m.canonMode
            ? buildCanonView({
                  step: m.edition.advanceStep,
                  draft,
                  profile,
                  canonCareer: m.canonCareer,
                  featName: catalog.featName,
              })
            : undefined,
        careerName: catalog.careerName,
        profile,
        xp: m.canonMode ? undefined : m.rules?.creation,
        shown: (key: string, final: string | number) =>
            reveal.rolling && !reveal.settled.has(key) && key in reveal.display
                ? (reveal.display[key] ?? final)
                : final,
        preview: m.preview,
        stepErrors: m.stepErrors,
        story: m.story,
        reveal,
    };
}
