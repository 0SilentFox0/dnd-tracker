import { useEffect, useState } from 'react';

export const PRESENCE_MS = 220;

export function usePresence(open: boolean, ms = PRESENCE_MS) {
    const [present, setPresent] = useState(open);

    if (open && !present) setPresent(true);

    useEffect(() => {
        if (open) return;

        const timer = setTimeout(() => setPresent(false), ms);

        return () => clearTimeout(timer);
    }, [open, ms]);

    return { present: open || present, state: open ? 'open' : 'closed' } as const;
}
