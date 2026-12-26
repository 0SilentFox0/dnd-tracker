import { useState } from 'react';

import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';

export function useDockExpansion({
    collapseOn,
    collapseTick,
    defaultExpanded,
    corner,
}: {
    collapseOn: string | null;
    collapseTick: number;
    defaultExpanded?: boolean;
    corner: boolean;
}) {
    const wide = useMediaQuery(DESKTOP_QUERY);

    const [choice, setChoice] = useState<boolean | null>(null);

    const [seenCollapseOn, setSeenCollapseOn] = useState(collapseOn);

    const [seenTick, setSeenTick] = useState(collapseTick);

    if (collapseOn !== seenCollapseOn || collapseTick !== seenTick) {
        setSeenCollapseOn(collapseOn);
        setSeenTick(collapseTick);

        if (
            (collapseOn !== null && collapseOn !== seenCollapseOn) ||
            collapseTick > seenTick
        )
            setChoice(false);
    }

    return {
        expanded: choice ?? defaultExpanded ?? (corner && wide),
        set: setChoice,
    };
}
