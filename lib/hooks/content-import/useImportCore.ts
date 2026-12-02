'use client';

import { useCallback, useEffect, useRef } from 'react';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';

export function useImportCore() {
    const queryClient = useQueryClient();

    const controller = useRef<AbortController | null>(null);

    const abort = useCallback(() => controller.current?.abort(), []);

    useEffect(() => abort, [abort]);

    const startRequest = useCallback(() => {
        controller.current?.abort();

        controller.current = new AbortController();

        return controller.current;
    }, []);

    const invalidate = useCallback(
        (keys: QueryKey[]) =>
            Promise.all(
                keys.map((queryKey) =>
                    queryClient.invalidateQueries({ queryKey })
                )
            ),
        [queryClient]
    );

    return { startRequest, abort, invalidate };
}
