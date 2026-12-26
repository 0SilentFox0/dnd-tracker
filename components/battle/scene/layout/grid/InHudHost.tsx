'use client';

import type { ReactNode } from 'react';

import type { HudHostId } from './hud-slot-context';

import { InHudHost as SharedInHudHost } from '@/components/common/hud-grid/InHudHost';

export function InHudHost({
    id,
    phone,
    children,
}: {
    id: HudHostId;
    phone?: boolean;
    children: ReactNode;
}) {
    return (
        <SharedInHudHost id={id} inline={phone}>
            {children}
        </SharedInHudHost>
    );
}
