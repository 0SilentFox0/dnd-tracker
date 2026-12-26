import { useDeferredValue, useMemo } from 'react';

import { toArtifactReferencePreview } from '@/lib/utils/artifacts/reference-preview';
import type { ArtifactSetOption } from '@/types/artifacts';

/** The card beside the form, drawn behind the typing */
export function useArtifactPreview(
    data: Parameters<typeof toArtifactReferencePreview>[0],
    sets: ArtifactSetOption[]
) {
    return useDeferredValue(
        useMemo(
            () =>
                toArtifactReferencePreview(data, {
                    setName:
                        sets.find((x) => x.id === data.setId)?.name ?? null,
                }),
            [data, sets]
        )
    );
}
