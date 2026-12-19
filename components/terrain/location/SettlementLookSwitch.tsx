'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { settlementLookOf } from '@/lib/utils/terrain/settlement/oblique';

export function SettlementLookSwitch({ api }: { api: Pick<TerrainEditorApi, 'scene' | 'updateScene'> }) {
    const t = useTranslations('terrain.location.look');

    const id = useId();

    return (
        <HudSegmented
            id={id}
            label={t('label')}
            value={settlementLookOf(api.scene)}
            onValueChange={(stampLook) => api.updateScene({ stampLook }, { undoable: false })}
            options={[
                { value: 'painted', label: t('painted') },
                { value: 'schematic', label: t('schematic') },
            ]}
        />
    );
}
