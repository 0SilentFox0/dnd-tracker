import { useDeferredValue, useMemo } from 'react';

import { toArtifactReferencePreview } from '@/lib/utils/artifacts/reference-preview';
import type { IdName } from '@/types/common';

/** The card beside the form, drawn behind the typing */
export function useArtifactPreview(
    data: Parameters<typeof toArtifactReferencePreview>[0],
    sets: IdName[],
    selected: string | null
) {
    return useDeferredValue(
        useMemo(
            () =>
                toArtifactReferencePreview(data, {
                    setName: sets.find((x) => x.id === selected)?.name ?? null,
                }),
            [data, sets, selected]
        )
    );
}
