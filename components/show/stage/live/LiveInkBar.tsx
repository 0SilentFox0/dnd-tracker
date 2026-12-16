'use client';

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

export function LiveInkBar({ bar }: { bar: LiveInkBarModel }) {
    const t = useTranslations('show.live.ink');

    const { mode, color, hasInk, available } = bar;

    const disabledHint = t('unavailable');

    const off = { disabled: !available, disabledHint };

    return (
        <HudToolbar
            label={t('label')}
            className="w-fit border-0 bg-transparent p-0 [--hud-cell:40px]"
        >
            <HudToolTile
                compact
                icon={LaserIcon}
                label={{
                    name: t('laser.name'),
                    hint: t('laser.hint'),
                    hotkey: 'L',
                }}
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
                state={{ ...off, active: mode === 'marker' }}
                onClick={() =>
                    bar.setMode(mode === 'marker' ? null : 'marker')
                }
            />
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
            <HudToolTile
                compact
                icon={InkClearIcon}
                label={{
                    name: t('clear.name'),
                    hint: t('clear.hint'),
                    hotkey: 'X',
                }}
                state={{ ...off, disabled: !available || !hasInk }}
                onClick={bar.clear}
            />
        </HudToolbar>
    );
}
