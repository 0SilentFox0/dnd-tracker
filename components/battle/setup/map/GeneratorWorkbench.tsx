'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { BattleMap } from '@/components/battle/map';
import { GeneratorPanel } from '@/components/battle/map/panels/generator/GeneratorPanel';
import { MapWorkbench } from '@/components/maps/editor/MapWorkbench';
import { BattleTerrainSurface } from '@/components/terrain/battle/BattleTerrainEditor';
import { GeneratedThumbnail } from '@/components/terrain/battle/GeneratedThumbnail';
import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import { useGeneratorSetup } from '@/lib/hooks/battle-maps/useGeneratorSetup';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';

const NO_PARTICIPANTS: never[] = [];

const LEFT_RAIL = { sidebarSide: 'left' } as const;

const LOOK = { className: 'h-full' } as const;

const SETUP_EDITING = { showDefaultBackground: false, dmView: true, art: null } as const;

const PREVIEW_MAP = {
    background: null,
    plainGrid: true,
    opacity: DEFAULT_BATTLE_MAP.opacity,
} as const;

export function GeneratorWorkbench({
    campaignId,
    onSaved,
    onCancel,
    initialDims,
}: {
    campaignId: string;
    onSaved: (mapId: string) => void;
    onCancel: () => void;
    initialDims: MapDims;
}) {
    const t = useTranslations('battleSetup.map');

    const tg = useTranslations('maps.generator');

    const [fullscreen, setFullscreen] = useState(false);

    const { generator, accept, terrain } = useGeneratorSetup(
        campaignId,
        onSaved,
        initialDims
    );

    const { generated } = generator.draft;

    const { dims } = generator.size;

    const map = useMemo(() => ({ ...dims, ...PREVIEW_MAP }), [dims]);

    const editing = SETUP_EDITING;

    if (terrain)
        return (
            <BattleTerrainSurface
                ensureOwner={terrain.owner.ensureOwner}
                initial={{ scene: terrain.generated.scene, masks: terrain.generated.masks, startDirty: true }}
                grid={dims.gridType ?? 'square'}
                getSaveBase={terrain.owner.saveBase}
                onClose={terrain.close}
            />
        );

    return (
        <MapWorkbench
            fullscreen={{
                value: fullscreen,
                set: setFullscreen,
                label: t('fullscreen'),
            }}
            layout={LEFT_RAIL}
            canvas={
                generated ? (
                    <div className="flex h-full items-center justify-center p-3">
                        <GeneratedThumbnail
                            generated={generated}
                            className="max-h-full max-w-full rounded-sm border border-hud-rule object-contain"
                        />
                    </div>
                ) : (
                    <BattleMap map={map} participants={NO_PARTICIPANTS} look={LOOK} editing={editing} />
                )
            }
            sidebar={
                <GeneratorPanel
                    generator={generator}
                    showPreview={false}
                    accept={{
                        label: tg('accept'),
                        pending: accept.isPending,
                        onAccept: () => void accept.run(),
                    }}
                    onCancel={onCancel}
                />
            }
        />
    );
}
