'use client';

import { useMemo } from 'react';

import { useArtifactRefs } from '@/lib/hooks/artifacts';
import { slugTail } from '@/lib/utils/characters/choices/kit';

export interface QuizItemArt {
    name: string;
    icon?: string;
}

/** Campaign items by slug and by its tail: weapon options are "longsword", items are "srd-2024_longsword" */
export function useQuizItemArt(campaignId: string, enabled: boolean) {
    const { data } = useArtifactRefs(campaignId, { enabled });

    return useMemo(() => {
        const slugs = new Set<string>();

        const byKey = new Map<string, QuizItemArt>();

        for (const { slug, name, icon } of data ?? []) {
            if (!slug) continue;

            const art = { name, icon: icon ?? undefined };

            slugs.add(slug);
            byKey.set(slug, art);
            byKey.set(slugTail(slug), art);
        }

        return {
            artOf: (key: string) => byKey.get(key),
            /** a kit grants items by the exact slug, the tail is not enough */
            isMissing: (slug: string) => !!data && !slugs.has(slug),
        };
    }, [data]);
}
