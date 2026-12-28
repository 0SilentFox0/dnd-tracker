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
    const pathname = usePathname() ?? '';

    const enabled = isAvailable(pathname);

    useSearchHotkey(enabled);

    const open = useSearchWindowOpen();

    const [loaded, setLoaded] = useState(false);

    if (open && !loaded) setLoaded(true);

    // browser Back changes the page under the window
    useEffect(() => searchWindow.close(), [pathname]);

    return enabled && loaded ? <HelpSearchDialog open={open} /> : null;
}
