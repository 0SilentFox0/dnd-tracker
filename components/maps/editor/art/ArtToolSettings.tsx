'use client';

import { useTranslations } from 'next-intl';

import { ArtSection } from './ArtSection';
import { FloorMaterialPicker } from './FloorMaterialPicker';
import { LightControls } from './LightControls';
import { OpeningOptions } from './OpeningOptions';
import { StampControls } from './StampControls';
import { StampPalette } from './StampPalette';
import { WallMaterialPicker } from './WallMaterialPicker';

import { HudSegmented, HudToggleChip } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { FLOOR_TOOLS } from '@/lib/constants/map-art/lights';
import { BLOCKED_MATERIALS } from '@/lib/constants/map-art/materials';
import { isStampTool, type useMapArtEditor } from '@/lib/hooks/battle-maps';
import { useScrollIntoViewOnChange } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';

type Art = ReturnType<typeof useMapArtEditor>;

function BlockedMaterialPicker({ materials }: { materials: Art['materials'] }) {
    const t = useTranslations('maps.editor.art');

    const tm = useTranslator('maps');

    const options = [
        { id: null, label: t('blockedMaterials.none') },
        ...BLOCKED_MATERIALS.map(({ id }) => ({
            id,
            label: tm(`editor.art.blockedMaterials.${id}`),
        })),
    ];

    return (
        <div className="flex flex-wrap gap-1.5">
            {options.map(({ id, label }) => (
                <HudToggleChip
                    key={label}
                    active={materials.blocked === id}
                    onClick={() => materials.set({ blocked: id })}
                >
                    {label}
                </HudToggleChip>
            ))}
        </div>
    );
}

function StampSettings({
    art,
    tool,
}: {
    art: Art;
    tool: 'stamp' | 'stamp-select';
}) {
    const t = useTranslations('maps.editor.art');

    const ts = useTranslations('maps.editor.stamps');

    const { stamps } = art;

    return (
        <ArtSection title={ts('tool')}>
            <HudSegmented
                id="art-stamp-mode"
                label={ts('tool')}
                value={tool}
                options={[
                    { value: 'stamp', label: t('stampPlace') },
                    { value: 'stamp-select', label: ts('select') },
                ]}
                onValueChange={(next) => {
                    art.clearNotice();
                    art.setTool(next);
                }}
            />
            {tool === 'stamp' && (
                <StampPalette
                    selected={stamps.asset}
                    onSelect={stamps.setAsset}
                />
            )}
            <StampControls
                api={stamps}
                selected={art.scene?.stamps.find(
                    (s) => s.id === stamps.selectedId
                )}
            />
        </ArtSection>
    );
}

/** What the chosen tool draws with; scrolls into view when the tool changes. */
export function ArtToolSettings({ art }: { art: Art }) {
    const t = useTranslations('maps.editor.art');

    const { tool, materials } = art;

    const ref = useScrollIntoViewOnChange(tool);

    return (
        <div
            ref={ref}
            className="scroll-mt-14 scroll-mb-24 space-y-4 empty:hidden"
        >
            {tool && FLOOR_TOOLS.includes(tool) && tool !== 'floor-erase' && (
                <ArtSection title={t('floorMaterial')}>
                    <FloorMaterialPicker
                        selected={materials.floor}
                        onSelect={(floor) => materials.set({ floor })}
                    />
                </ArtSection>
            )}
            {(tool === 'wall' || tool === 'room') && (
                <ArtSection title={t('wallMaterialTitle')}>
                    <WallMaterialPicker
                        selected={materials.wall}
                        onSelect={(wall) => materials.set({ wall })}
                    />
                </ArtSection>
            )}
            {tool === 'opening' && (
                <ArtSection>
                    <OpeningOptions materials={materials} />
                </ArtSection>
            )}
            {tool === 'blocked' && (
                <ArtSection>
                    <Label className="text-xs">{t('blockedMaterial')}</Label>
                    <BlockedMaterialPicker materials={materials} />
                </ArtSection>
            )}
            {tool === 'light' && (
                <ArtSection title={t('lights')}>
                    <LightControls art={art} />
                </ArtSection>
            )}
            {isStampTool(tool) && <StampSettings art={art} tool={tool} />}
        </div>
    );
}
