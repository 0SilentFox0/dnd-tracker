'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

import { LORE_KEY } from '@/lib/utils/rules/builder/lore-entry';

const PARAM = 'chapter';

/** The chapter named by the address */
export const useLoreAddressChapter = () =>
    useSearchParams()?.get(PARAM) ?? undefined;

/** Keeps `?chapter=` in step with the open chapter, so that browser Back returns to it */
export function useLoreAddressSync(
    chapterId: string | undefined,
    active: boolean
) {
    const params = useSearchParams();

    // the section switch writes the address later than `active` turns on
    const section = params?.get('section') ?? LORE_KEY;

    useEffect(() => {
        if (!active || !chapterId || section !== LORE_KEY) return;

        const url = new URL(window.location.href);

        if (url.searchParams.get(PARAM) === chapterId) return;

        url.searchParams.set(PARAM, chapterId);
        window.history.replaceState(null, '', url);
    }, [active, chapterId, section]);
}
