'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { BattleTerrainEditor } from './BattleTerrainEditor';

import { Button } from '@/components/ui/button';
import type { useMapEditorDraft } from '@/lib/hooks/battle-maps';
import type { BattleMapInput, BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import type { GeneratedBattle } from '@/lib/utils/terrain/generate/battle';

export interface BattleTerrainHost {
    owned: boolean;
    draft: ReturnType<typeof useMapEditorDraft>;
    /** Refetches the map and rebuilds the editor draft from it; called after a saved terrain session. */
    refresh(): Promise<void>;
    /** A freshly generated scene waiting to be opened in the editor. */
    generated: GeneratedBattle | null;
    clearGenerated(): void;
}

export function BattleTerrainLauncher({
    campaignId,
    mapId,
    host,
    convert,
}: {
    campaignId: string;
    mapId: string;
    host: BattleTerrainHost;
    convert?: boolean;
}) {
    const t = useTranslations('terrain.battle');

    const [open, setOpen] = useState(false);

    const { draft } = host;

    const { map, value } = draft.editor.state;

    const getSaveBase = (): BattleMapSaveInput | undefined => {
        const name = draft.name.value.trim();

        if (!value || !name) return undefined;

        const { walls = [], bars = [], ...rest } = value;

        return {
            name,
            map: rest as BattleMapInput['map'],
            walls,
            bars,
            expectedVersion: draft.version,
        };
    };

    return (
        <>
            <div className="space-y-2">
                <p className="text-xs leading-relaxed text-hud-muted">{t('openHint')}</p>
                <Button type="button" size="sm" onClick={() => setOpen(true)}>
                    {convert ? t('convert') : t('open')}
                </Button>
            </div>
            {(open || host.generated) && (
                <BattleTerrainEditor
                    campaignId={campaignId}
                    mapId={mapId}
                    dims={{ cols: map.cols, rows: map.rows, grid: gridOf(map) }}
                    generated={host.generated ?? undefined}
                    getSaveBase={getSaveBase}
                    onClose={(saved) => {
                        setOpen(false);
                        host.clearGenerated();

                        if (saved) void host.refresh();
                    }}
                />
            )}
        </>
    );
}
