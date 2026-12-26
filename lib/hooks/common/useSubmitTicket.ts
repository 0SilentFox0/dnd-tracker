'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * Call it when a request is sent; the returned check says whether its answer still belongs to the
 * flow: a closed wizard or a later submit make it stale.
 */
export function useSubmitTicket(step: string): () => () => boolean {
    const issued = useRef(0);

    useEffect(() => {
        if (step === 'closed') issued.current += 1;
    }, [step]);

    return useCallback(() => {
        const mine = ++issued.current;

        return () => issued.current === mine;
    }, []);
}
