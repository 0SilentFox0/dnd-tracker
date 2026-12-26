import { type RefObject, useEffect, useRef } from 'react';

import { prefersReducedMotion } from '@/lib/hooks/common/device/media-query';

export function useScrollIntoViewOnChange(
    dep: unknown,
    opts: { block?: ScrollLogicalPosition } = {}
): RefObject<HTMLDivElement | null> {
    const ref = useRef<HTMLDivElement>(null);

    const previous = useRef(dep);

    const { block = 'nearest' } = opts;

    useEffect(() => {
        if (Object.is(previous.current, dep)) return;

        previous.current = dep;
        ref.current?.scrollIntoView?.({
            block,
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
    }, [dep, block]);

    return ref;
}
