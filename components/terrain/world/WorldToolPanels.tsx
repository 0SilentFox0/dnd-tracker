'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import {
    CloudSnow,
    Droplet,
    Droplets,
    Flame,
    Ghost,
    Skull,
    Snowflake,
    Sprout,
    Sun,
    TreePalm,
    Waves,
    Wheat,
} from 'lucide-react';

import { ChannelTiles, DensitySlider, EraseSwitch, type PanelProps, SizeSlider } from './WorldPanelParts';
import { WorldLandStampPanel, WorldSeaStampPanel } from './WorldStampPanel';

import { HudChipTabs } from '@/components/hud/page';
import { SelectField } from '@/components/ui/select-field';
import {
    GROUND_CHANNELS,
    WATER_CHANNELS,
    WORLD_FX_CHANNELS,
    WORLD_SCALES,
    type WorldScale,
    worldScaleOf,
} from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import type { TerrainStyle } from '@/types/terrain';

const GROUND_ICONS = {
    grass: Sprout,
    desert: Sun,
    snow: Snowflake,
    swamp: Droplets,
    jungle: TreePalm,
    savanna: Wheat,
    volcanic: Flame,
};

const WATER_ICONS = { shallow: Waves, deep: Droplet, ice: Snowflake, cursed: Ghost, lagoon: TreePalm };

const FX_ICONS = { blizzard: CloudSnow, hell: Skull };

const STYLES: TerrainStyle[] = ['color', 'ink'];

const SHAPES = ['land', 'sea'] as const;

export function WorldToolPanels({ api, ...base }: Omit<PanelProps, 'sceneSize'> & { api: TerrainEditorApi }) {
    const t = useTranslations('terrain.world');

    const { state, onChange } = base;

    const props: PanelProps = { ...base, sceneSize: api.scene.size };

    const style = api.scene.style;

    const scale = worldScaleOf(api.scene);

    useEffect(() => {
        if (state.worldScale !== scale) onChange({ worldScale: scale });
    }, [scale, state.worldScale, onChange]);

    const tool = (() => {
        switch (api.tool) {
            case 'world-shape':
                return (
                    <>
                        <HudChipTabs
                            ariaLabel={t('shape.label')}
                            items={SHAPES.map((key) => ({
                                key,
                                label: t(`shape.${key}`),
                                active: state.shape === key,
                                onSelect: () => onChange({ shape: key }),
                            }))}
                        />
                        <SizeSlider {...props} />
                    </>
                );
            case 'world-ground':
                return (
                    <>
                        <ChannelTiles
                            label={t('ground.label')}
                            tiles={(['grass', ...GROUND_CHANNELS] as const).map((id) => ({
                                id,
                                icon: GROUND_ICONS[id],
                                name: t(`ground.names.${id}`),
                            }))}
                            value={state.ground}
                            onSelect={(ground) => onChange({ ground })}
                        />
                        <SizeSlider {...props} />
                        <DensitySlider {...props} />
                    </>
                );
            case 'world-water':
                return (
                    <>
                        <ChannelTiles
                            label={t('water.label')}
                            tiles={WATER_CHANNELS.map((id) => ({ id, icon: WATER_ICONS[id], name: t(`water.names.${id}`) }))}
                            value={state.water}
                            onSelect={(water) => onChange({ water })}
                        />
                        <EraseSwitch checked={state.waterErase} onChange={(waterErase) => onChange({ waterErase })} />
                        <SizeSlider {...props} />
                        <DensitySlider {...props} />
                    </>
                );
            case 'world-fx':
                return (
                    <>
                        <ChannelTiles
                            label={t('fx.label')}
                            tiles={WORLD_FX_CHANNELS.map((id) => ({ id, icon: FX_ICONS[id], name: t(`fx.names.${id}`) }))}
                            value={state.fx}
                            onSelect={(fx) => onChange({ fx })}
                        />
                        <EraseSwitch checked={state.fxErase} onChange={(fxErase) => onChange({ fxErase })} />
                        <SizeSlider {...props} />
                        <DensitySlider {...props} />
                    </>
                );
            case 'world-land-stamps':
                return <WorldLandStampPanel {...props} style={style} />;
            case 'world-sea-stamps':
                return <WorldSeaStampPanel {...props} style={style} />;
            case 'world-erase':
                return (
                    <>
                        <SizeSlider {...props} />
                        <EraseSwitch checked={state.eraseSymbols} onChange={(eraseSymbols) => onChange({ eraseSymbols })} label={t('erase.symbols')} />
                        <EraseSwitch checked={state.eraseNature} onChange={(eraseNature) => onChange({ eraseNature })} label={t('erase.nature')} />
                    </>
                );
            default:
                return null;
        }
    })();

    return (
        <div className="flex flex-col gap-3">
            <HudChipTabs
                ariaLabel={t('map.style.label')}
                items={STYLES.map((key) => ({
                    key,
                    label: t(`map.style.${key}`),
                    active: style === key,
                    onSelect: () => api.updateScene({ style: key }),
                }))}
            />
            <SelectField
                aria-label={t('scale.label')}
                value={String(scale)}
                onValueChange={(v) => api.updateScene({ worldScale: Number(v) as WorldScale })}
                options={WORLD_SCALES.map((value) => ({ value: String(value), label: t(`scale.${value}`) }))}
            />
            {tool}
        </div>
    );
}
