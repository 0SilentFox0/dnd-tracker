'use client';

import { useTranslations } from 'next-intl';
import { Paintbrush } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { TerrainEntry } from '@/lib/hooks/battle-maps';
import { BATTLE_TERRAIN_MAX_SIDE } from '@/lib/utils/terrain/convert/fit-size';

/** Entry of the map editor into the terrain painter. */
export function BattleTerrainLauncher({ entry }: { entry: TerrainEntry }) {
    const t = useTranslations('terrainEntry');

    const { owned, blocked, resized } = entry;

    return (
        <div className="space-y-2">
            <p className="text-xs leading-relaxed text-hud-muted">{owned ? t('editHint') : t('openHint')}</p>
            <Button type="button" size="sm" disabled={!!blocked} onClick={() => void entry.open()}>
                <Paintbrush aria-hidden />
                {owned ? t('edit') : t('open')}
            </Button>
            {blocked === 'tooLarge' && (
                <p className="text-xs text-hud-muted">{t('tooLarge', { max: BATTLE_TERRAIN_MAX_SIDE })}</p>
            )}
            {blocked === 'unsaved' && <p className="text-xs text-hud-muted">{t('saveFirst')}</p>}
            {resized && !blocked && <p className="text-xs text-hud-muted">{t('resized')}</p>}
        </div>
    );
}
