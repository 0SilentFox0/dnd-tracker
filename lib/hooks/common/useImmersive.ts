'use client';

import { useEffect } from 'react';

/** Marks the document so CSS can hide the app header and campaign rail while `enabled`. */
export function useImmersive(enabled: boolean) {
    useEffect(() => {
        if (!enabled) return;

        const root = document.documentElement;

        root.setAttribute('data-immersive', '');

        return () => root.removeAttribute('data-immersive');
    }, [enabled]);
}
