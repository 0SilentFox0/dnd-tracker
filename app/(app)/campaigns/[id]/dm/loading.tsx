'use client';

import { usePathname } from 'next/navigation';

import { DmRouteSkeleton } from './dm-route-skeleton';

export default function Loading() {
    return (
        <DmRouteSkeleton
            path={usePathname().replace(/^\/campaigns\/[^/]+\/dm/, '') || '/'}
        />
    );
}
