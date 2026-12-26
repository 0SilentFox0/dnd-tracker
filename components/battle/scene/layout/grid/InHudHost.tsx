'use client';

import type { ReactNode } from 'react';

import type { HudHostId } from './hud-slot-context';

import { InHudHost as SharedInHudHost } from '@/components/common/hud-grid/InHudHost';

/** The shared one, not a wrapper: an extra component renders on every camera step */
export const InHudHost: (props: {
    id: HudHostId;
    inline?: boolean;
    children: ReactNode;
}) => ReactNode = SharedInHudHost;
