'use client';

import { type ReactNode, useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { BrushHud } from './BrushHud';
import { BrushSettingsCard } from './BrushSettingsCard';
import { MapToolPalette } from './MapToolPalette';
import { activeToolOf } from './palette-tools';

import {
    type BattleMapScene,
    useDmToolsLayout,
    useDmToolsMode,
    useDmToolsUsage,
} from '@/lib/hooks/battle';

export function MapDmTools({
    scene,
    phone,
    busy,
    fogControls,
}: {
    scene: BattleMapScene;
    phone: boolean;
    busy: boolean;
    fogControls: ReactNode;
}) {
    const t = useTranslations('battleDm.tools');

    const tTerrain = useTranslations('battle.map.terrain.brushes');

    const { mode } = useDmToolsMode();

    const inUse = useDmToolsUsage();

    const { paletteOpen } = useDmToolsLayout();

    const { closeTools } = scene;

    const { readOnly } = scene.viewer;

    // a hidden palette must not leave a tool grabbing map clicks
    useEffect(() => {
        if ((!paletteOpen || readOnly) && busy) closeTools();
    }, [paletteOpen, readOnly, busy, closeTools]);

    if (readOnly || !scene.placement) return null;

    const active = activeToolOf(scene);

    const brush = scene.terrainTool?.active
        ? scene.terrainTool.brush.kind
        : null;

    const name = active
        ? brush
            ? tTerrain(brush)
            : t(`${active}.name`)
        : null;

    const palette = (
        <>
            <MapToolPalette
                scene={scene}
                mode={mode}
                inUse={inUse}
                phone={phone}
            />
            {paletteOpen && (
                <BrushSettingsCard
                    scene={scene}
                    phone={phone}
                    fogControls={fogControls}
                />
            )}
        </>
    );

    return (
        <>
            {phone ? (
                <div className="pointer-events-none absolute inset-x-2 top-[6.25rem] z-20 flex flex-col items-start gap-1.5">
                    {palette}
                </div>
            ) : (
                palette
            )}
            {name && paletteOpen && (
                <BrushHud name={name} phone={phone} onDone={closeTools} />
            )}
        </>
    );
}
