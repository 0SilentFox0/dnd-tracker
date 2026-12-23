'use client';

import { useTranslations } from 'next-intl';
import { PanelRight, PanelRightClose } from 'lucide-react';

import { STRIP, TILE } from './strip-classes';

import { CallToolTile } from '@/components/call/CallToolTile';
import { PlayerViewToggle } from '@/components/common/shell/PlayerViewToggle';
import { DiceRoller } from '@/components/dice/DiceRoller';
import { HUD_FRAME_LIT } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { FullscreenButton } from '@/components/show/stage/FullscreenButton';
import type { ShowHostMode } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

/** Right strip: dice for a player, the console and player view for the DM, fullscreen for both. */
export function ToolStrip({
    isDM,
    playerView,
    hostMode,
    onDiceActive,
    className,
}: {
    isDM: boolean;
    playerView: { enabled: boolean; toggle: () => void };
    hostMode?: { mode: ShowHostMode; toggle: () => void };
    onDiceActive(active: boolean): void;
    className: string;
}) {
    const t = useTranslations('show');

    const hosting = hostMode?.mode === 'host';

    return (
        <div className={cn(className, STRIP, 'ml-auto')}>
            {!isDM && (
                <DiceRoller
                    onActiveChange={onDiceActive}
                    triggerClassName={TILE}
                />
            )}
            {isDM && !playerView.enabled && hostMode && (
                <HudToolTile
                    variant="compact"
                    icon={hosting ? PanelRightClose : PanelRight}
                    label={{
                        name: hosting ? t('rail.hide') : t('rail.show'),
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
    );
}
