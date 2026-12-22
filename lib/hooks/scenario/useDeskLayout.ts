'use client';

import { useMediaQuery } from '@/lib/hooks/common/useMediaQuery';

// desk container thresholds (800 / 1040) plus the 60px campaign rail
export const SCENES_DRAWER_QUERY = '(max-width: 860px)';
export const CONTEXT_DRAWER_QUERY = '(max-width: 1100px)';

export function useDeskLayout() {
    return {
        scenesInDrawer: useMediaQuery(SCENES_DRAWER_QUERY),
        contextInDrawer: useMediaQuery(CONTEXT_DRAWER_QUERY),
    };
}
