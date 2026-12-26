import { useDeferredValue, useMemo } from 'react';

import { useFeats } from '@/lib/hooks/systems-kit';
import type { BackgroundData, BackgroundFormData } from '@/systems/d20/types/backgrounds';

export function useBackgroundFormView(
    campaignId: string,
    backgroundId: string,
    data: BackgroundFormData
) {
    const { data: feats = [] } = useFeats(campaignId);

    const preview = useDeferredValue(
        useMemo<BackgroundData>(
            () => ({ id: backgroundId, ...data }),
            [backgroundId, data]
        )
    );

    const originOptions = useMemo(
        () =>
            feats
                .filter((f) => f.type === 'origin')
                .map((f) => ({ value: f.id, label: f.name })),
        [feats]
    );

    return { preview, originOptions };
}
