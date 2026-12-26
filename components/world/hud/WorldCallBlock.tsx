'use client';

import { useTranslations } from 'next-intl';

import { HUD_FRAME_PANEL } from '@/components/hud';
import { useCall, useCallDockSlot } from '@/lib/hooks/call';
import { cn } from '@/lib/utils';

function CallRoom() {
    const t = useTranslations('call');

    const bind = useCallDockSlot('battle');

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
            <div ref={bind} />
        </div>
    );
}

/** Empty outside a call: joining stays where it is today */
export function WorldCallBlock() {
    const { status } = useCall();

    return status === 'idle' || status === 'connecting' ? null : <CallRoom />;
}
