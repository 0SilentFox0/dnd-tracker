'use client';

import { usePathname } from 'next/navigation';

import { DmRouteSkeleton } from './dm-route-skeleton';

/** System-gate fallback of the DM subtree: the skeleton of the current route, so the page header does not jump when the gate opens */
export function DmPathSkeleton() {
    const path = (usePathname() ?? '').replace(/^\/campaigns\/[^/]+\/dm/, '');

    return <DmRouteSkeleton path={path || '/'} />;
}
