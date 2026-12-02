'use client';

import { useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { mapHref } from '@/lib/utils/world/map-href';

export function useMapNavigate(method: 'push' | 'replace') {
    const router = useRouter();

    const pathname = usePathname();

    return useCallback(
        (mapId: string | null) => router[method](mapHref(pathname, mapId)),
        [router, pathname, method]
    );
}
