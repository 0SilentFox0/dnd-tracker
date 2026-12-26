'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Phone } from 'lucide-react';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { CallJoinPill } from '@/components/call/CallJoinPill';
import { HUD_FRAME_PANEL, HudIconButton } from '@/components/hud';
import { useHudBlock } from '@/lib/hooks/battle';
import {
    useCall,
    useCallDockSlot,
    useCallEntryPoint,
    useCallPresence,
    useCallSession,
    useCallToolbarTarget,
    useTokenCams,
    useTokenCamsHotkey,
} from '@/lib/hooks/call';
import { useActiveSession } from '@/lib/hooks/sessions';
import { cn } from '@/lib/utils';

// towards the middle of the screen
const POPUP_AT = {
    left: 'top-0 left-[calc(100%+0.375rem)]',
    right: 'top-0 right-[calc(100%+0.375rem)]',
    top: 'top-[calc(100%+0.375rem)] left-0',
    bottom: 'bottom-[calc(100%+0.375rem)] left-0',
};

function CallButton({
    open,
    onToggle,
}: {
    open: boolean;
    onToggle(): void;
}) {
    const t = useTranslations('call');

    const { status } = useCall();

    const { isDM } = useCallSession();

    const { participants, speaking } = useCallPresence();

    const idle = status === 'idle' || status === 'connecting';

    const box = useHudSlot();

    // a block large enough holds the room itself instead of a button
    const room = !!box && box.px.w >= 220 && box.px.h >= 120;

    const bindSlot = useCallDockSlot(
        (room || open) && !idle ? 'battle' : 'none'
    );

    const content = idle ? (
        <CallJoinPill isDM={isDM} />
    ) : (
        <div ref={bindSlot} />
    );

    if (room)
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
                {content}
            </div>
        );

    return (
        <span className="relative">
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
            {open && (
                <div
                    role="group"
                    aria-label={t('tile.label')}
                    className={cn(
                        HUD_FRAME_PANEL,
                        'pointer-events-auto absolute z-30 flex w-max flex-col gap-2 p-2',
                        POPUP_AT[box?.side ?? 'left']
                    )}
                >
                    {content}
                </div>
            )}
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

    const inGrid = !!useHudSlot();

    const { available } = useTokenCams();

    useTokenCamsHotkey(available);

    const shown = !(status === 'idle' && !(session && availability?.configured));

    useCallEntryPoint(shown);

    if (!shown) return null;

    const button = (
        <CallButton open={open} onToggle={() => setOpen((v) => !v)} />
    );

    if (inGrid)
        return (
            <div
                className={cn(
                    'pointer-events-auto flex size-full items-start',
                    allHidden && 'hidden'
                )}
            >
                {button}
            </div>
        );

    // `hidden` loses to `flex`, so the class does the hiding
    if (toolbar)
        return createPortal(
            <span className={allHidden ? 'hidden' : 'contents'}>{button}</span>,
            toolbar
        );

    return (
        <div
            data-call-corner={allHidden ? undefined : ''}
            className={cn(
                HUD_FRAME_PANEL,
                'hud-tool-col hud-tool-col-v pointer-events-auto absolute top-[4.5rem] left-3 z-20',
                allHidden && 'hidden'
            )}
        >
            {button}
        </div>
    );
}
