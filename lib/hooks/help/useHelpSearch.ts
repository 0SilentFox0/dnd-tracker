'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { useCampaignNav } from './campaign-nav';
import { useHelpTexts } from './useHelpTexts';

import type { OnboardingRole } from '@/lib/onboarding/types';
import { docsForPath, searchHelp } from '@/lib/utils/help';

export function useHelpSearch(query: string, enabled: boolean) {
    const { docs, t, isError, retry } = useHelpTexts(enabled);

    const nav = useCampaignNav();

    const pathname = usePathname();

    const role: OnboardingRole | undefined = nav
        ? nav.isDM
            ? 'dm'
            : 'player'
        : undefined;

    const hits = useMemo(
        () => searchHelp(docs, query, role),
        [docs, query, role]
    );

    const suggested = useMemo(
        () => docsForPath(docs, pathname, role),
        [docs, pathname, role]
    );

    const status: 'loading' | 'error' | 'ready' = t
        ? 'ready'
        : isError
          ? 'error'
          : 'loading';

    return { hits, docs, suggested, status, retry };
}
