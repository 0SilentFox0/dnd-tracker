import { useMemo, useState } from 'react';

import { VISIBLE_STEP_ERRORS } from './draft-form-helpers';
import { buildDraftSections } from './draft-form-view';
import { useWfrpDraftModel } from './useWfrpDraftModel';
import { useWfrpDraftSubmit } from './useWfrpDraftSubmit';
import { useWfrpIdentityDraft } from './useWfrpIdentityDraft';

import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import {
    useCampaignMembers,
    useCharacterQuiz,
    useQuizLeaveGuard,
} from '@/lib/hooks/systems-kit';
import { cryptoRandom } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { WfrpDraftIdentityInput } from '@/systems/wfrpcreation/api/draft';
import {
    buildWfrpQuiz,
    stepOfError,
    wfrpFilled,
    type WfrpQuizStepId,
} from '@/systems/wfrpcreation/rules/quiz';

export interface WfrpDraftFormOptions {
    campaignId: string;
    characterId?: string;
    initialIdentity?: WfrpDraftIdentityInput;
    dm?: { characterType: CharacterTypeValue };
    rng?: Rng;
}

export function useWfrpDraftForm({
    campaignId,
    characterId,
    initialIdentity,
    dm,
    rng = cryptoRandom,
}: WfrpDraftFormOptions) {
    const identityOnly = !!characterId;

    const model = useWfrpDraftModel({ campaignId, identityOnly, rng });

    const { canonMode, draft, preview, story, reveal } = model;

    const sections = buildDraftSections(model);

    const [ownerId, setOwnerId] = useState('');

    const { members } = useCampaignMembers(dm ? campaignId : '');

    const needsPlayer = dm?.characterType === CharacterType.PLAYER;

    const {
        identity,
        edited,
        view: identityView,
        applyStory,
    } = useWfrpIdentityDraft({
        initialIdentity,
        story,
    });

    const def = useMemo(
        () => buildWfrpQuiz({ canon: canonMode, needsPlayer, identityOnly }),
        [canonMode, needsPlayer, identityOnly]
    );

    const quiz = useCharacterQuiz({
        def,
        values: {
            filled: wfrpFilled({
                name: identity.name,
                ownerId,
                profile: model.profile,
                picks: draft.picks,
                careerRolls: draft.career.rolls,
                careerBonus: sections.canon?.distribution,
                talentCount: model.talentCount,
                preview,
                story:
                    Object.values(story.answers).some((a) => a.trim()) ||
                    !!identity.background?.trim() ||
                    !!identity.goals?.length,
            }),
        },
        role: dm ? 'dm' : 'player',
        storageKey: `character-quiz:wfrp:${campaignId}`,
    });

    const [revealed, setRevealed] = useState(false);

    const { run, saved, ...submit } = useWfrpDraftSubmit({
        campaignId,
        characterId,
        speciesId: draft.speciesId,
        picks: draft.picks,
        identity,
        dm: dm && {
            characterType: dm.characterType,
            controlledBy: needsPlayer ? ownerId : '',
        },
        onRejected: ([first]) => {
            if (!first) return;

            setRevealed(true);

            const step = stepOfError(def, first);

            if (step) quiz.goTo(step);
        },
    });

    useQuizLeaveGuard(quiz.stepIndex > 0 || edited, saved);

    const onCreate = () => {
        if (reveal.rolling) return;

        if (!quiz.canCreate) {
            setRevealed(true);
            quiz.goToFirstMissing();

            return;
        }

        run(applyStory());
    };

    const stepErrors = (id: WfrpQuizStepId) =>
        (preview && !preview.ok ? preview.errors : []).filter(
            (code) =>
                VISIBLE_STEP_ERRORS.has(code) &&
                stepOfError(def, code) === id &&
                (code !== 'CAREER_UNKNOWN' || !!draft.career.id)
        );

    return {
        quiz,
        revealed,
        stepErrors,
        ...sections,
        story: { ...story, leave: () => void applyStory() },
        identity: identityView,
        submit: { ...submit, onCreate },
        dm: dm && {
            needsPlayer,
            members,
            ownerId,
            setOwnerId,
        },
    };
}
