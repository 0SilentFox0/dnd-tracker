'use client';

import type { ReactNode } from 'react';

import {
    type GameShellNavItem,
    HudGameShell,
} from '@/components/hud';
import { HeaderActions } from '@/components/layout/header/HeaderActions';
import { HeaderHomeLink } from '@/components/layout/header/HeaderHomeLink';

export function GameShellClient({
    items,
    activeId,
    title,
    breadcrumbRootLabel,
    fit,
    children,
}: {
    items: GameShellNavItem[];
    activeId: string;
    title: string;
    breadcrumbRootLabel?: string;
    fit?: boolean;
    children: ReactNode;
}) {
    return (
        <HudGameShell
            items={items}
            activeId={activeId}
            header={{ title, breadcrumbRootLabel }}
            fit={fit}
            home={<HeaderHomeLink />}
            actions={<HeaderActions />}
        >
            {children}
        </HudGameShell>
    );
}
