import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { cleanIdentity, serverIssueCodes } from './draft-form-helpers';

import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useNavigateFresh } from '@/lib/hooks/common';
import { characterKeys, characterWriteKeys } from '@/lib/hooks/systems-kit';
import type {
    WfrpDraftIdentityInput,
    WfrpDraftInput,
} from '@/systems/wfrpcreation/api/draft';
import {
    createWfrpDraft,
    updateWfrpDraftIdentity,
} from '@/systems/wfrpcreation/api/draft';
import type { CreationPicks } from '@/systems/wfrpcreation/rules';

export interface WfrpDraftSubmitOptions {
    campaignId: string;
    characterId?: string;
    speciesId?: string;
    picks: CreationPicks;
    identity: WfrpDraftIdentityInput;
    dm?: { characterType: CharacterTypeValue; controlledBy: string };
    onRejected(issueCodes: string[]): void;
}

export function useWfrpDraftSubmit({
    campaignId,
    characterId,
    speciesId,
    picks,
    identity: { name, avatar },
    dm,
    onRejected,
}: WfrpDraftSubmitOptions) {
    const navigateFresh = useNavigateFresh();

    const queryClient = useQueryClient();

    const sent = useRef(false);

    const hero = { speciesId, picks, ownerId: dm?.controlledBy };

    const mutation = useMutation({
        mutationFn: ({
            identity,
        }: typeof hero & { identity: WfrpDraftIdentityInput }) => {
            if (characterId)
                return updateWfrpDraftIdentity(
                    campaignId,
                    characterId,
                    cleanIdentity(identity)
                );

            const body: WfrpDraftInput = {
                ...cleanIdentity(identity),
                speciesId: speciesId ?? '',
                career: picks.career,
                stats: picks.stats,
                talents: picks.talents,
                ...(picks.canon && { canon: picks.canon }),
                ...(dm && {
                    owner: {
                        type: dm.characterType,
                        controlledBy: dm.controlledBy,
                    },
                }),
            };

            return createWfrpDraft(campaignId, body);
        },
        onSuccess: async () => {
            const keys = dm
                ? characterWriteKeys(campaignId)
                : [characterKeys.sheet(campaignId)];

            await Promise.all(
                keys.map((queryKey) =>
                    queryClient.invalidateQueries({ queryKey })
                )
            );
            navigateFresh(
                dm
                    ? `/campaigns/${campaignId}/dm/characters?type=${dm.characterType}`
                    : `/campaigns/${campaignId}/character`
            );
        },
        onError: (error) => {
            sent.current = false;
            onRejected(serverIssueCodes(error));
        },
    });

    const refused = mutation.variables;

    // not the whole identity: leaving the story rewrites the biography by itself
    const unchanged =
        refused?.picks === picks &&
        refused.speciesId === speciesId &&
        refused.ownerId === hero.ownerId &&
        refused.identity.name === name &&
        refused.identity.avatar === avatar;

    const error = unchanged ? mutation.error : null;

    return {
        // stays closed after success: the page is leaving, one more click would create a second hero
        run: (identity: WfrpDraftIdentityInput) => {
            if (sent.current) return;

            sent.current = true;
            mutation.mutate({ ...hero, identity });
        },
        isPending: mutation.isPending || mutation.isSuccess,
        saved: mutation.isSuccess,
        error,
        issueCodes: serverIssueCodes(error),
    };
}
