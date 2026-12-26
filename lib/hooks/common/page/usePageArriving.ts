'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import {
    createExternalStore,
    useStore,
} from '@/lib/hooks/common/external-store';

const settledPath = createExternalStore<string | null>(null);

const pendingRoutes = createExternalStore(0);

export function useMarkRoutePending() {
    useEffect(() => {
        pendingRoutes.set((n) => n + 1);

        return () => pendingRoutes.set((n) => n - 1);
    }, []);
}

/** True in the commit that brings a new path and while its loading screen stands; false for every later update of the page */
export function usePageArriving(): boolean {
    const pathname = usePathname();

    const settled = useStore(settledPath, (path) => path, null);

    const pending = useStore(pendingRoutes, (n) => n > 0, false);

    useEffect(() => settledPath.set(pathname), [pathname]);

    return pending || settled !== pathname;
}
