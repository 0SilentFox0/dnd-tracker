import type { ReactNode } from 'react';

import { usePresence } from '@/lib/hooks/common';

/** Keeps a conditionally mounted overlay alive long enough to play its exit animation. */
export function Presence({
    show,
    children,
}: {
    show: boolean;
    children: (open: boolean) => ReactNode;
}) {
    const { present } = usePresence(show);

    return present ? children(show) : null;
}
