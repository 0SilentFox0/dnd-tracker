'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LogOut, PanelRight, PanelRightClose } from 'lucide-react';

import './stage-chrome.css';
import { AudioDock } from '@/components/audio/AudioDock';
import { UnlockSoundButton } from '@/components/audio/UnlockSoundButton';
import { CallToolTile } from '@/components/call/CallToolTile';
import { PlayerViewToggle } from '@/components/common/shell/PlayerViewToggle';
import { DiceRoller } from '@/components/dice/DiceRoller';
import { HUD_FRAME_LIT, HUD_FRAME_PANEL } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { FullscreenButton } from '@/components/show/stage/FullscreenButton';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { usePlayerAudio } from '@/lib/hooks/audio';
import { useCallDockSlot } from '@/lib/hooks/call';
import { useIdle } from '@/lib/hooks/common';
import type { ShowHostMode } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

const IDLE_MS = 3000;

const STRIP = cn(
    HUD_FRAME_PANEL,
    'flex h-11 min-w-0 items-center gap-0.5 px-1 [--hud-cell:36px] max-sm:[--hud-cell:40px]'
);

const TILE = 'hud-tool-cell text-hud-ink';

const isKeyboardFocus = (el: EventTarget) => {
    try {
        return (el as Element).matches(':focus-visible');
    } catch {
        return false;
    }
};

export function PlayerStageChrome({
    campaignId,
    isDM,
    playerView,
    hostMode,
    onIdleChange,
}: {
    campaignId: string;
    isDM: boolean;
    playerView: { enabled: boolean; toggle: () => void };
    // omitted on narrow screens, where the console is a sheet
    hostMode?: { mode: ShowHostMode; toggle: () => void };
    onIdleChange?: (idle: boolean) => void;
}) {
    const t = useTranslations('show');

    const { state, sound } = usePlayerAudio();

    const [focused, setFocused] = useState(false);

    const [diceActive, setDiceActive] = useState(false);

    const effectiveDM = isDM && !playerView.enabled;

    const bindStageSlot = useCallDockSlot(
        effectiveDM
            ? hostMode?.mode === 'host'
                ? 'showConsole'
                : 'none'
            : 'showStage'
    );

    const idle = useIdle(IDLE_MS, !effectiveDM && !diceActive);

    const hidden = idle && !focused;

    useEffect(() => {
        onIdleChange?.(hidden);

        return () => onIdleChange?.(false);
    }, [hidden, onIdleChange]);

    const group = cn(
        'transition-opacity duration-300 motion-reduce:transition-none',
        hidden ? 'pointer-events-none opacity-0' : 'pointer-events-auto'
    );

    const muted = !effectiveDM && !!state?.track && !sound.unlocked;

    return (
        <div
            data-show-chrome
            data-hidden={hidden || undefined}
            onFocus={(e) => setFocused(isKeyboardFocus(e.target))}
            onBlur={() => setFocused(false)}
            className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2"
        >
            {hidden && (
                <div
                    data-show-chrome-guard
                    className="pointer-events-auto absolute -inset-3"
                />
            )}
            {effectiveDM ? (
                // music UI lives in the rail; this only keeps a YouTube track playing
                <AudioDock placement="hidden" />
            ) : (
                (!isDM || !!state?.track) && (
                <div className={cn(group, STRIP)}>
                    {!isDM && (
                        <>
                            <TooltipProvider delayDuration={280}>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Link
                                            href={`/campaigns/${campaignId}`}
                                            aria-label={t('exit')}
                                            className={TILE}
                                        >
                                            <LogOut aria-hidden />
                                        </Link>
                                    </TooltipTrigger>
                                    <TooltipContent>{t('exit')}</TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                            <span
                                aria-hidden
                                className="mx-0.5 h-6 w-px shrink-0 bg-hud-rule"
                            />
                        </>
                    )}
                    <AudioDock placement="bar" />
                    {!isDM && <CallToolTile variant="showStage" />}
                </div>
                )
            )}
            {!effectiveDM && (
                <div
                    ref={bindStageSlot}
                    className={cn(group, 'absolute top-14 left-0 empty:hidden')}
                />
            )}
            {hidden && muted && (
                <div
                    data-show-sound-hint
                    className="pointer-events-auto absolute top-0 left-0 opacity-60"
                >
                    <UnlockSoundButton
                        variant="outline"
                        className="size-9 px-0"
                        labelClassName="sr-only"
                    />
                </div>
            )}
            <div className={cn(group, STRIP, 'ml-auto')}>
                {!isDM && (
                    <DiceRoller
                        onActiveChange={setDiceActive}
                        triggerClassName={TILE}
                    />
                )}
                {effectiveDM && hostMode && (
                    <HudToolTile
                        variant="compact"
                        icon={
                            hostMode.mode === 'host'
                                ? PanelRightClose
                                : PanelRight
                        }
                        label={{
                            name:
                                hostMode.mode === 'host'
                                    ? t('rail.hide')
                                    : t('rail.show'),
                            hotkey: 'H',
                        }}
                        onClick={hostMode.toggle}
                    />
                )}
                {isDM && (
                    <PlayerViewToggle
                        enabled={playerView.enabled}
                        onToggle={playerView.toggle}
                        labels={{
                            on: t('playerView.on'),
                            off: t('playerView.off'),
                        }}
                        className={cn(
                            'hud-tool-cell',
                            playerView.enabled && HUD_FRAME_LIT
                        )}
                    />
                )}
                {isDM && <CallToolTile variant="showConsole" />}
                <FullscreenButton className={TILE} />
            </div>
        </div>
    );
}
