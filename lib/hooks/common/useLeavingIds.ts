import { useCallback, useState } from 'react';

export function useLeavingIds() {
    const [ids, setIds] = useState<ReadonlySet<string>>(new Set());

    const leave = useCallback(
        (id: string) => setIds((cur) => new Set(cur).add(id)),
        []
    );

    const restore = useCallback(
        (id: string) =>
            setIds((cur) => {
                const next = new Set(cur);

                next.delete(id);

                return next;
            }),
        []
    );

    return { ids, leave, restore };
}
