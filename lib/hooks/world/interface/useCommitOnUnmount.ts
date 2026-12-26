'use client';

import { useEffect, useRef } from 'react';

/** Blur never comes to a field the grid remounts or a closed panel takes away */
export function useCommitOnUnmount(commit: () => void) {
    const latest = useRef(commit);

    useEffect(() => {
        latest.current = commit;
    });

    useEffect(() => () => latest.current(), []);
}
