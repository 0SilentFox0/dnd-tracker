'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { RangeRow } from '@/components/battle/setup/map/shared/RangeRow';
import { HudToggleChip, HudToolbar } from '@/components/hud';
import { LIGHT_LEVELS } from '@/lib/constants/battle-light';
import type { MapLightTool } from '@/lib/hooks/battle';

export function MapLightPicker({ tool }: { tool: MapLightTool }) {
    const t = useTranslations('battle.map');

    const tl = useTranslations('battleCommon.light');

    const ts = useTranslations('battleSetup.map');

    const [draft, setDraft] = useState<number | null>(null);

    const [held, setHeld] = useState<number | null>(null);

    const opacity =
        draft ?? (tool.pending && held !== null ? held : tool.gridOpacity);

    return (
        <div className="space-y-2">
        <HudToolbar
            label={t('tools.light')}
            className="max-w-[calc(100%-1rem)] text-hud-bone"
        >
            {LIGHT_LEVELS.map((level) => (
                <HudToggleChip
                    key={level}
                    active={tool.current === level}
                    disabled={tool.pending}
                    onClick={() => tool.choose(level)}
                >
                    {tl(level)}
                </HudToggleChip>
            ))}
        </HudToolbar>
            {tool.current !== 'bright' && (
                <p className="text-xs text-hud-muted">{t('lightHint')}</p>
            )}
            <RangeRow
                id="battle-grid-opacity"
                label={ts('opacity', {
                    value: `${Math.round(opacity * 100)}%`,
                })}
                value={opacity}
                range={{ min: 0, max: 1, step: 0.05, disabled: tool.pending }}
                onChange={setDraft}
                onCommit={(v) => {
                    setDraft(null);
                    setHeld(v);
                    tool.setGridOpacity(v);
                }}
            />
        </div>
    );
}
