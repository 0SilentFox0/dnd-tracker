'use client';

import { useMarkRoutePending } from '@/lib/hooks/common';

/** Every loading screen renders it, so the page that replaces the screen fades in like a navigation */
export function RoutePending() {
    useMarkRoutePending();

    return null;
}
