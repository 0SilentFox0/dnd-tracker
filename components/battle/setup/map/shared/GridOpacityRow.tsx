'use client';

import { useTranslations } from 'next-intl';

import { RangeRow } from './RangeRow';

import type { BattleMapEditor } from '@/lib/hooks/battles';

export function GridOpacityRow({ editor }: { editor: BattleMapEditor }) {
    const t = useTranslations('battleSetup.map');

    const { opacity } = editor.state.map;

    return (
        <RangeRow
            id="map-opacity"
            label={t('opacity', { value: `${Math.round(opacity * 100)}%` })}
            value={opacity}
            range={{ min: 0, max: 1, step: 0.05 }}
            onChange={editor.actions.setOpacity}
        />
    );
}
