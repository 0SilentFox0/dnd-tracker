import { useDeferredValue, useMemo } from 'react';

import { buildClassProgression } from '@/systems/d20/rules/classes/progression';
import { toClassReferencePreview } from '@/systems/d20/rules/classes/reference/preview';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';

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
