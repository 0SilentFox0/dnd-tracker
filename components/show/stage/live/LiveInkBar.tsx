'use client';

import type { CSSProperties } from 'react';
import { useTranslations } from 'next-intl';

import { HudToolbar } from '@/components/hud';
import {
    InkClearIcon,
    LaserIcon,
    MarkerIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { INK_SWATCHES } from '@/components/show/face/ink-swatches';
import { LIVE_INK_COLORS } from '@/lib/constants/show';
import type { LiveInkBarModel } from '@/lib/hooks/show';

// inline: the unlayered .hud-tool-col rule outranks a Tailwind custom-property utility
const CELL = { '--hud-cell': '40px' } as CSSProperties;

export function LiveInkBar({ bar }: { bar: LiveInkBarModel }) {
    const t = useTranslations('show.live.ink');

    const { mode, color, hasInk, available } = bar;

    const disabledHint = t('unavailable');

    const off = { disabled: !available, disabledHint };

    return (
        <HudToolbar
            label={t('label')}
            framed
            className="w-fit shrink-0 flex-nowrap"
            style={CELL}
        >
            <HudToolTile
                compact
                icon={LaserIcon}
                label={{
                    name: t('laser.name'),
                    hint: t('laser.hint'),
                    hotkey: 'L',
                }}
                showKey
                state={{ ...off, active: mode === 'laser' }}
                onClick={() => bar.setMode(mode === 'laser' ? null : 'laser')}
            />
            <HudToolTile
                compact
                icon={MarkerIcon}
                label={{
                    name: t('marker.name'),
                    hint: t('marker.hint'),
                    hotkey: 'M',
                }}
                showKey
                state={{ ...off, active: mode === 'marker' }}
                onClick={() =>
                    bar.setMode(mode === 'marker' ? null : 'marker')
                }
            />
            {mode === 'marker' && (
                // one group: the toolbar hairline separates it from the tools, not each swatch
                <div data-ink-swatches className="flex">
                    {LIVE_INK_COLORS.map((c) => (
                        <HudToolTile
                            key={c}
                            compact
                            icon={INK_SWATCHES[c]}
                            label={{ name: t(`colors.${c}`), hint: t('label') }}
                            state={{ ...off, active: color === c }}
                            onClick={() => bar.setColor(c)}
                        />
                    ))}
                </div>
            )}
            <HudToolTile
                compact
                icon={InkClearIcon}
                label={{
                    name: t('clear.name'),
                    hint: t('clear.hint'),
                    hotkey: 'X',
                }}
                showKey
                state={{ ...off, disabled: !available || !hasInk }}
                onClick={bar.clear}
            />
        </HudToolbar>
    );
}
