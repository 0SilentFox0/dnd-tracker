import { useDeferredValue, useMemo } from 'react';

import { buildClassProgression } from '@/lib/utils/characters/classes';
import { toClassReferencePreview } from '@/lib/utils/characters/classes/reference-preview';
import type { ClassFormData } from '@/types/classes';

export function useClassFormDerived(id: string, data: ClassFormData) {
    const progression = useMemo(
        () => buildClassProgression({ id, ...data }),
        [id, data]
    );

    const preview = useDeferredValue(
        useMemo(() => toClassReferencePreview(data, { id }), [data, id])
    );

    return { progression, preview };
}
