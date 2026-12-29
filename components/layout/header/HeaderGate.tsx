'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

import {
    isFullBleedRoute,
    isInterfaceEditorRoute,
    shouldUseGameShell,
} from '@/components/layout/game-shell-route';
import { AUTH_SCREENS } from '@/lib/constants/platform/site';

// split chunk: public pages return null and must not download the auth stack
const Header = dynamic(() =>
    import('@/components/layout/header/Header').then((m) => m.Header)
);

export function HeaderGate() {
    const pathname = usePathname();

    if (
        shouldUseGameShell(pathname) ||
        isFullBleedRoute(pathname) ||
        isInterfaceEditorRoute(pathname) ||
        pathname?.startsWith('/admin') ||
        AUTH_SCREENS.some((p) => pathname?.startsWith(p))
    )
        return null;

    return <Header />;
}
