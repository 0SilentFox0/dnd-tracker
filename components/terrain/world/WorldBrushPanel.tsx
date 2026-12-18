'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import {
    CloudSnow,
    Droplets,
    Flame,
    LandPlot,
    MountainSnow,
    Skull,
    Snowflake,
    Sun,
    TreePalm,
    Trees,
    Waves,
    Wheat,
} from 'lucide-react';

import { HudToolTile } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { HudChipTabs } from '@/components/hud/page';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { SwitchField } from '@/components/ui/switch-field';
import { refScale, WORLD_BRUSHES, type WorldBrushId } from '@/lib/constants/terrain/world-channels';
import { type TerrainEditorApi, WORLD_BRUSH_REF_RADIUS, type WorldBrushState } from '@/lib/hooks/terrain';
import type { TerrainStyle } from '@/types/terrain';

const ICONS: Record<WorldBrushId, PaletteIcon> = {
    land: LandPlot,
    sea: Waves,
    forest: Trees,
    mount: MountainSnow,
    desert: Sun,
    snow: Snowflake,
    swamp: Droplets,
    jungle: TreePalm,
    savanna: Wheat,
    volcanic: Flame,
    blizzard: CloudSnow,
    hell: Skull,
};

const STYLES: TerrainStyle[] = ['color', 'ink'];

interface WorldBrushPanelProps {
    state: WorldBrushState;
    onChange(patch: Partial<WorldBrushState>): void;
    api: TerrainEditorApi;
}

export function WorldBrushPanel({ state, onChange, api }: WorldBrushPanelProps) {
    const t = useTranslations('terrain.world.brush');

    const id = useId();

    const k = refScale(api.scene.size);

    const fixedAlpha = state.brush === 'land' || state.brush === 'sea';

    if (api.tool !== 'world-brush') return null;

    return (
        <div className="flex flex-col gap-3">
            <div role="group" aria-label={t('brushes')} className="grid grid-cols-4 gap-1.5">
                {WORLD_BRUSHES.map((brush) => (
                    <HudToolTile
                        key={brush}
                        variant="compact"
                        icon={ICONS[brush]}
                        label={{ name: t(`names.${brush}`) }}
                        state={{ active: state.brush === brush }}
                        onClick={() => onChange({ brush })}
                    />
                ))}
            </div>
            <SwitchField
                id={`${id}-erase`}
                label={t('erase')}
                checked={state.erase}
                onCheckedChange={(erase) => onChange({ erase })}
            />
            <div className="flex flex-col gap-1">
                <Label htmlFor={`${id}-size`} className="hud-label">
                    {t('size')}
                </Label>
                <Slider
                    id={`${id}-size`}
                    min={WORLD_BRUSH_REF_RADIUS.min}
                    max={WORLD_BRUSH_REF_RADIUS.max}
                    step={1}
                    value={Math.round(state.size * k)}
                    onValueChange={(value) => onChange({ size: value / k })}
                />
            </div>
            {!fixedAlpha && (
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`${id}-density`} className="hud-label">
                        {t('density')}
                    </Label>
                    <Slider
                        id={`${id}-density`}
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={state.density}
                        onValueChange={(density) => onChange({ density })}
                    />
                </div>
            )}
            <HudChipTabs
                ariaLabel={t('style.label')}
                items={STYLES.map((style) => ({
                    key: style,
                    label: t(`style.${style}`),
                    active: api.scene.style === style,
                    onSelect: () => api.updateScene({ style }),
                }))}
            />
        </div>
    );
}
