import { useState } from 'react';

import { FULL_STEPS, type WfrpDraftStepId } from './draft-form-helpers';
import { buildDraftSections, stepValidity } from './draft-form-view';
import { useWfrpDraftModel } from './useWfrpDraftModel';
import { useWfrpDraftSubmit } from './useWfrpDraftSubmit';
import { useWfrpIdentityDraft } from './useWfrpIdentityDraft';

import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import { useCampaignMembers } from '@/lib/hooks/campaigns';
import { cryptoRandom } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { WfrpDraftIdentityInput } from '@/systems/wfrp/api/types';

export type { WfrpDraftStepId };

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

    const { draft, profile, preview, story, species, catalog } = model;

    const [ownerId, setOwnerId] = useState('');

    const { members } = useCampaignMembers(dm ? campaignId : '');

    const needsPlayer = dm?.characterType === CharacterType.PLAYER;

    const steps = identityOnly
        ? (['identity'] as WfrpDraftStepId[])
        : FULL_STEPS;

    const [index, setIndex] = useState(0);

    const stepId = steps[index];

    const {
        identity,
        view: identityView,
        applyStory,
    } = useWfrpIdentityDraft({
        initialIdentity,
        story,
    });

    const valid = stepValidity({
        draft,
        profile,
        preview,
        canonMode: model.canonMode,
        talentCount: model.talentCount,
        errorsFor: model.errorsFor,
        identityOnly,
        identityValid: identity.name.trim().length > 0,
        ownerOk: !needsPlayer || !!ownerId,
    });

    const submit = useWfrpDraftSubmit({
        campaignId,
        characterId,
        identity,
        speciesId: draft.speciesId,
        picks: draft.picks,
        canRun: valid.identity,
        dm: dm && {
            characterType: dm.characterType,
            controlledBy: needsPlayer ? ownerId : '',
        },
    });

    const loading = catalog.races.isPending || catalog.profiles.isPending;

    return {
        step: {
            id: stepId,
            index,
            total: steps.length,
            canNext: valid[stepId],
            hideNext: stepId === 'species' && (loading || species.length === 0),
            next: () => {
                if (stepId === 'story') applyStory();

                setIndex((i) => Math.min(i + 1, steps.length - 1));
            },
            back: () => setIndex((i) => Math.max(i - 1, 0)),
        },
        ...buildDraftSections(model, loading),
        identity: identityView,
        submit,
        dm: dm && {
            needsPlayer,
            members,
            ownerId,
            setOwnerId,
        },
    };
}
