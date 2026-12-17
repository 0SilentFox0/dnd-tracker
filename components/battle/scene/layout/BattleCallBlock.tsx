'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Phone } from 'lucide-react';

import { CallJoinPill } from '@/components/call/CallJoinPill';
import { HUD_FRAME_PANEL, HudIconButton } from '@/components/hud';
import { useHudBlock } from '@/lib/hooks/battle';
import {
    useCall,
    useCallDockSlot,
    useCallPresence,
    useCallSession,
    useCallToolbarTarget,
    useTokenCams,
    useTokenCamsHotkey,
} from '@/lib/hooks/call';
import { useActiveSession } from '@/lib/hooks/sessions';
import { cn } from '@/lib/utils';

function CallButton({
    open,
    onToggle,
    hidden,
}: {
    open: boolean;
    onToggle(): void;
    hidden: boolean;
}) {
    const t = useTranslations('call');

    const { status } = useCall();

    const { isDM } = useCallSession();

    const { participants, speaking } = useCallPresence();

    const bindSlot = useCallDockSlot('battle');

    const idle = status === 'idle' || status === 'connecting';

    return (
        <span className="relative" hidden={hidden}>
            <HudIconButton
                aria-label={t('tile.label')}
                title={t('tile.label')}
                aria-haspopup="true"
                aria-expanded={open}
                onClick={onToggle}
                className={cn(
                    'hud-tool-cell pointer-coarse:min-h-0',
                    !idle && speaking && 'hud-frame-lit'
                )}
            >
                <Phone aria-hidden />
                {idle ? (
                    <span
                        aria-hidden
                        className="absolute top-1 right-1 size-2 rounded-full bg-hud-accent"
                    />
                ) : (
                    <span className="absolute right-0.5 bottom-0.5 rounded-sm bg-hud-accent px-1 text-xs leading-4 font-bold text-hud-accent-ink">
                        {participants}
                    </span>
                )}
            </HudIconButton>
            <div
                role="group"
                aria-label={t('tile.label')}
                hidden={!open}
                className={cn(
                    HUD_FRAME_PANEL,
                    'pointer-events-auto absolute top-0 left-[calc(100%+0.375rem)] z-30 flex w-max flex-col gap-2 p-2',
                    !open && 'hidden'
                )}
            >
                {idle && <CallJoinPill isDM={isDM} />}
                <div ref={bindSlot} />
            </div>
        </span>
    );
}

export function BattleCallBlock() {
    const { status, availability } = useCall();

    const { campaignId } = useCallSession();

    const session = useActiveSession(campaignId).data?.session;

    const { allHidden } = useHudBlock('call');

    const toolbar = useCallToolbarTarget();

    const [open, setOpen] = useState(false);

    useTokenCamsHotkey(useTokenCams().available);

    if (status === 'idle' && !(session && availability?.configured))
        return null;

    const button = (
        <CallButton
            open={open}
            onToggle={() => setOpen((v) => !v)}
            hidden={allHidden}
        />
    );

    if (toolbar) return createPortal(button, toolbar);

    return (
        <div
            hidden={allHidden}
            className={cn(
                HUD_FRAME_PANEL,
                'hud-tool-col hud-tool-col-v pointer-events-auto absolute top-[4.5rem] left-3 z-20'
            )}
        >
            {button}
        </div>
    );
}
