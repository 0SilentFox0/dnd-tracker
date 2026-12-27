'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

import { AUTH_SCREENS } from '@/lib/constants/platform/site';
import {
    searchWindow,
    useSearchHotkey,
    useSearchWindowOpen,
} from '@/lib/hooks/help';

const HelpSearchDialog = dynamic(
    () => import('./HelpSearchDialog').then((m) => m.HelpSearchDialog),
    { ssr: false }
);

const isAvailable = (pathname: string) =>
    !AUTH_SCREENS.some((p) => pathname.startsWith(p)) &&
    !pathname.includes('/dm/print');

export function HelpSearchGate() {
    const enabled = isAvailable(usePathname() ?? '');

    useSearchHotkey(enabled);

    const open = useSearchWindowOpen();

    const [loaded, setLoaded] = useState(false);

    if (open && !loaded) setLoaded(true);

    useEffect(() => {
        if (!enabled) searchWindow.close();
    }, [enabled]);

    return enabled && loaded ? <HelpSearchDialog open={open} /> : null;
}
