'use client';

import { useTranslations } from 'next-intl';

import { HudToggleChip, HudToolbar } from '@/components/hud';
import { LIGHT_LEVELS } from '@/lib/constants/battle-light';
import type { MapLightTool } from '@/lib/hooks/battle';

export function MapLightPicker({ tool }: { tool: MapLightTool }) {
    const t = useTranslations('battle.map');

    const tl = useTranslations('battleCommon.light');

    return (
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
    );
}
