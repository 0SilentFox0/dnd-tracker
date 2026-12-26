import { useEffect, useEffectEvent } from 'react';

/** Preselects the first option once the list loads: the steps depend on it and must not appear later */
export function useFirstOption(
    value: string | undefined,
    first: string | undefined,
    pick: (id: string) => void
) {
    const apply = useEffectEvent(pick);

    useEffect(() => {
        if (!value && first) apply(first);
    }, [value, first]);
}
