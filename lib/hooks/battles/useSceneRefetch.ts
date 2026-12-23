import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleKeys } from './keys';

import type { BattleScene } from '@/types/api';

/** One scene GET per burst of projected deltas (one turn is several actions). */
export const PROJECTED_REFETCH_DEBOUNCE_MS = 400;

export interface SceneRefetch {
    /** a delta is lost: GET now, or together with the deferred one */
    lost(version: number): void;
    /** a delta this viewer may not take as is: GET unless the own answer brings `version` first */
    defer(version: number): void;
}

export function useSceneRefetch(
    campaignId: string,
    battleId: string
): SceneRefetch {
    const queryClient = useQueryClient();

    const pendingRef = useRef<{
        version: number;
        timer: ReturnType<typeof setTimeout>;
    } | null>(null);

    const cancel = useCallback(() => {
        if (pendingRef.current) clearTimeout(pendingRef.current.timer);

        pendingRef.current = null;
    }, []);

    useEffect(() => cancel, [cancel, campaignId, battleId]);

    return useMemo(() => {
        const queryKey = battleKeys.scene(campaignId, battleId);

        const refetch = () => void queryClient.invalidateQueries({ queryKey });

        const check = () => {
            const pending = pendingRef.current;

            if (!pending) return;

            // the GET in flight may bring that version
            if (queryClient.isFetching({ queryKey, exact: true })) {
                pending.timer = setTimeout(
                    check,
                    PROJECTED_REFETCH_DEBOUNCE_MS
                );

                return;
            }

            pendingRef.current = null;

            const cached =
                queryClient.getQueryData<BattleScene>(queryKey)?.version;

            if (cached === undefined || cached < pending.version) refetch();
        };

        const defer = (version: number) => {
            if (pendingRef.current)
                pendingRef.current.version = Math.max(
                    pendingRef.current.version,
                    version
                );
            else
                pendingRef.current = {
                    version,
                    timer: setTimeout(check, PROJECTED_REFETCH_DEBOUNCE_MS),
                };
        };

        return {
            defer,
            lost: (version) =>
                pendingRef.current ? defer(version) : refetch(),
        };
    }, [battleId, campaignId, queryClient]);
}
