'use client';

import { useTranslations } from 'next-intl';

import { FloorMaterialPicker } from './FloorMaterialPicker';
import { StampControls } from './StampControls';
import { StampPalette } from './StampPalette';

import { FLOOR_TOOLS } from '@/lib/constants/map-art/lights';
import { isStampTool, type useMapArtEditor } from '@/lib/hooks/battle-maps';

type Art = ReturnType<typeof useMapArtEditor>;

const SECTION = 'space-y-3 rounded-lg border border-hud-rule bg-black/20 p-3';

const HEADING = 'hud-label';

export function WaterPanel({ art }: { art: Art }) {
    const t = useTranslations('maps.editor.art');

    const { tool, materials } = art;

    const floorActive = !!tool && FLOOR_TOOLS.includes(tool) && tool !== 'floor-erase';

    return (
        <div className="space-y-4">
            <section className={SECTION}>
                <h3 className={HEADING}>{t('water.floors')}</h3>
                <FloorMaterialPicker
                    water
                    selected={materials.floor}
                    onSelect={(floor) => {
                        materials.set({ floor });

                        if (!floorActive) art.setTool('floor');
                    }}
                />
            </section>
            <section className={SECTION}>
                <h3 className={HEADING}>{t('water.stamps')}</h3>
                <StampPalette
                    water
                    selected={art.stamps.asset}
                    onSelect={(id) => {
                        art.stamps.setAsset(id);

                        if (tool !== 'stamp') art.setTool('stamp');
                    }}
                />
                {isStampTool(tool) && (
                    <StampControls
                        api={art.stamps}
                        selected={art.scene?.stamps.find((s) => s.id === art.stamps.selectedId)}
                    />
                )}
            </section>
        </div>
    );
}
