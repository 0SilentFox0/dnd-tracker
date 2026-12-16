'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LogOut, PanelRight, PanelRightClose, Presentation } from 'lucide-react';

import './stage-chrome.css';
import { AudioDock } from '@/components/audio/AudioDock';
import { PlayerViewToggle } from '@/components/common/shell/PlayerViewToggle';
import { DiceRoller } from '@/components/dice/DiceRoller';
import { HudIconButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import { FullscreenButton } from '@/components/show/stage/FullscreenButton';
import { useIdle } from '@/lib/hooks/common';
import type { ShowHostMode } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

const IDLE_MS = 3000;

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
    hostMode?: { mode: ShowHostMode; toggle: () => void };
    onIdleChange?: (idle: boolean) => void;
}) {
    const t = useTranslations('show');

    const [focused, setFocused] = useState(false);

    const [diceActive, setDiceActive] = useState(false);

    const effectiveDM = isDM && !playerView.enabled;

    const idle = useIdle(IDLE_MS, !effectiveDM && !diceActive);

    const hidden = idle && !focused;

    useEffect(() => {
        onIdleChange?.(hidden);

        return () => onIdleChange?.(false);
    }, [hidden, onIdleChange]);

    const group = hidden ? 'pointer-events-none' : 'pointer-events-auto';

    return (
        <div
            data-show-chrome
            data-hidden={hidden || undefined}
            onFocus={(e) => setFocused(isKeyboardFocus(e.target))}
            onBlur={() => setFocused(false)}
            className={cn(
                'pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2 transition-opacity duration-300 motion-reduce:transition-none',
                hidden && 'opacity-0'
            )}
        >
            {hidden && (
                <div
                    data-show-chrome-guard
                    className="pointer-events-auto absolute -inset-3"
                />
            )}
            <div className={cn(group, 'flex items-center gap-2')}>
                <AudioDock placement="corner" />
                {!isDM && (
                    <>
                        <HudPill tone="accent" icon={<Presentation />} className="h-8">
                            {t('modeBadge')}
                        </HudPill>
                        <Link
                            href={`/campaigns/${campaignId}`}
                            className="hud-body ds-interactive inline-flex h-8 items-center gap-1 rounded-lg border border-hud-rule bg-hud-panel px-3 text-sm font-semibold text-hud-ink hover:bg-hud-panel-2"
                        >
                            <LogOut className="size-4" />
                            {t('exit')}
                        </Link>
                    </>
                )}
            </div>
            <div className={cn(group, 'flex gap-2')}>
                {!isDM && <DiceRoller onActiveChange={setDiceActive} />}
                {effectiveDM && hostMode && (
                    <HudIconButton
                        aria-label={
                            hostMode.mode === 'host'
                                ? t('rail.hide')
                                : t('rail.show')
                        }
                        onClick={hostMode.toggle}
                        className="rounded-lg border border-hud-rule bg-hud-panel"
                    >
                        {hostMode.mode === 'host' ? (
                            <PanelRightClose />
                        ) : (
                            <PanelRight />
                        )}
                    </HudIconButton>
                )}
                {isDM && (
                    <PlayerViewToggle
                        enabled={playerView.enabled}
                        onToggle={playerView.toggle}
                        labels={{
                            on: t('playerView.on'),
                            off: t('playerView.off'),
                        }}
                        className="rounded-lg border border-hud-rule bg-hud-panel"
                    />
                )}
                <FullscreenButton />
            </div>
        </div>
    );
}
