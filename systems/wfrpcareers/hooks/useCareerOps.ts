'use client';

import { useQueryClient } from '@tanstack/react-query';

import { useCrudMutation, useOptionalNotify } from '@/lib/hooks/common';
import { characterKeys } from '@/lib/hooks/systems-kit';
import type { CareerResult } from '@/systems/wfrpcareers/api/advancement';
import {
    advanceCharacterCareer,
    revertCharacterCareer,
    setCharacterCareer,
    tickCharacterTrapping,
} from '@/systems/wfrpcareers/api/advancement';
import type { Character } from '@/types/characters';

type CareerOp =
    | { kind: 'set'; careerId: string }
    | { kind: 'advance'; force?: boolean }
    | { kind: 'revert' }
    | { kind: 'trapping'; name: string; ticked: boolean };

export function useCareerOps(campaignId: string, characterId: string) {
    const queryClient = useQueryClient();

    const notify = useOptionalNotify();

    const mutation = useCrudMutation({
        mutationFn: (op: CareerOp) => {
            switch (op.kind) {
                case 'set':
                    return setCharacterCareer(
                        campaignId,
                        characterId,
                        op.careerId
                    );
                case 'advance':
                    return advanceCharacterCareer(
                        campaignId,
                        characterId,
                        op.force
                    );
                case 'revert':
                    return revertCharacterCareer(campaignId, characterId);
                case 'trapping':
                    return tickCharacterTrapping(campaignId, characterId, {
                        name: op.name,
                        ticked: op.ticked,
                    });
            }
        },
        invalidateKeys: [
            characterKeys.sheet(campaignId, characterId),
            characterKeys.log(campaignId, characterId),
            characterKeys.lists(campaignId),
        ],
        onSuccess: ({ characteristics }: CareerResult) =>
            queryClient.setQueryData<Character>(
                characterKeys.detail(campaignId, characterId),
                (old) => old && { ...old, characteristics }
            ),
        onError: (e) => notify(e.message),
    });

    return {
        setCareer: (careerId: string) =>
            mutation.mutateOk({ kind: 'set', careerId }),
        advanceCareer: (force?: boolean) =>
            mutation.mutateOk({ kind: 'advance', force }),
        revertCareer: () => mutation.mutateOk({ kind: 'revert' }),
        tickTrapping: (name: string, ticked: boolean) =>
            mutation.mutateOk({ kind: 'trapping', name, ticked }),
        isPending: mutation.isPending,
    };
}
