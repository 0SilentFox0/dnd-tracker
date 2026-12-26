'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HUD_FRAME_PANEL } from '@/components/hud';
import { cn } from '@/lib/utils';

/** The call block of a grid, large enough to hold the room itself */
export function CallRoomBox({ children }: { children: ReactNode }) {
    const t = useTranslations('call');

    return (
        <div
            role="group"
            aria-label={t('tile.label')}
            data-hud-call=""
            className={cn(
                HUD_FRAME_PANEL,
                'pointer-events-auto flex size-full flex-col gap-2 overflow-auto p-2'
            )}
        >
            {children}
        </div>
    );
}
