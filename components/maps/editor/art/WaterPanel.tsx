'use client';

import { useTranslations } from 'next-intl';

import { ArtSection } from './ArtSection';
import { FloorMaterialPicker } from './FloorMaterialPicker';
import { StampControls } from './StampControls';
import { StampPalette } from './StampPalette';

import { FLOOR_TOOLS } from '@/lib/constants/map-art/lights';
import { isStampTool, type useMapArtEditor } from '@/lib/hooks/battle-maps';

type Art = ReturnType<typeof useMapArtEditor>;

export function WaterPanel({ art }: { art: Art }) {
    const t = useTranslations('maps.editor.art');

    const { tool, materials } = art;

    const floorActive = !!tool && FLOOR_TOOLS.includes(tool) && tool !== 'floor-erase';

    return (
        <div className="space-y-4">
            <ArtSection title={t('water.floors')}>
                <FloorMaterialPicker
                    water
                    selected={materials.floor}
                    onSelect={(floor) => {
                        materials.set({ floor });

                        if (!floorActive) art.setTool('floor');
                    }}
                />
            </ArtSection>
            <ArtSection title={t('water.stamps')}>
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
            </ArtSection>
        </div>
    );
}
