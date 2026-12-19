'use client';

import { useTranslations } from 'next-intl';

import { WorldLabelPanel } from './WorldLabelPanel';
import { DensitySlider, EraseSwitch, type PanelProps, SizeSlider, SwatchPicker } from './WorldPanelParts';
import { WorldLandStampPanel, WorldSeaStampPanel } from './WorldStampPanel';

import { HudChipTabs } from '@/components/hud/page';
import { SelectField } from '@/components/ui/select-field';
import {
    GROUND_CHANNELS,
    stampLookOf,
    WATER_CHANNELS,
    WORLD_FX_CHANNELS,
    WORLD_SCALES,
    type WorldScale,
    worldScaleOf,
} from '@/lib/constants/terrain/world-channels';
import { type TerrainEditorApi, useWorldSwatches } from '@/lib/hooks/terrain';
import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import type { AtlasTone, StampLook, TerrainStyle } from '@/types/terrain';

const GROUND_IDS = ['grass', ...GROUND_CHANNELS] as const;

const PAINTED_ONLY_GROUNDS: readonly string[] = ['necrotic', 'cave'];

const STYLES: TerrainStyle[] = ['color', 'ink'];

const LOOKS: StampLook[] = ['painted', 'schematic'];

const TONES: AtlasTone[] = ['inkarnate', 'bright'];

const SHAPES = ['shape-land', 'shape-sea'] as const;

const NATURE_IDS: readonly WorldSwatchId[] = ['forest', 'mount', 'hills'];

const TOOL_SWATCHES: Record<string, readonly WorldSwatchId[]> = {
    'world-shape': SHAPES,
    'world-ground': GROUND_IDS,
    'world-water': WATER_CHANNELS,
    'world-fx': WORLD_FX_CHANNELS,
    'world-land-stamps': NATURE_IDS,
};

export function WorldToolPanels({ api, ...base }: Omit<PanelProps, 'sceneSize'> & { api: TerrainEditorApi }) {
    const t = useTranslations('terrain.world');

    const { state, onChange } = base;

    const props: PanelProps = { ...base, sceneSize: api.scene.size };

    const style = api.scene.style;

    const scale = worldScaleOf(api.scene);

    const look = stampLookOf(api.scene);

    const paintedLook = style === 'color' && look === 'painted';

    const tone = api.scene.atlasTone ?? 'inkarnate';

    const swatches = useWorldSwatches(TOOL_SWATCHES[api.tool] ?? [], style, scale, look);

    const tool = (() => {
        switch (api.tool) {
            case 'world-shape':
                return (
                    <>
                        <SwatchPicker
                            label={t('shape.label')}
                            options={SHAPES.map((id) => ({ id, name: t(`shape.${id === 'shape-land' ? 'land' : 'sea'}`) }))}
                            value={`shape-${state.shape}`}
                            onSelect={(id) => onChange({ shape: id === 'shape-land' ? 'land' : 'sea' })}
                            swatches={swatches}
                        />
                        <SizeSlider {...props} />
                    </>
                );
            case 'world-ground':
                return (
                    <>
                        <SwatchPicker
                            label={t('ground.label')}
                            options={GROUND_IDS.filter((id) => paintedLook || !PAINTED_ONLY_GROUNDS.includes(id)).map((id) => ({ id, name: t(`ground.names.${id}`) }))}
                            value={state.ground}
                            onSelect={(ground) => onChange({ ground })}
                            swatches={swatches}
                        />
                        <SizeSlider {...props} />
                        <DensitySlider {...props} />
                    </>
                );
            case 'world-water':
                return (
                    <>
                        <SwatchPicker
                            label={t('water.label')}
                            options={WATER_CHANNELS.map((id) => ({ id, name: t(`water.names.${id}`) }))}
                            value={state.water}
                            onSelect={(water) => onChange({ water })}
                            swatches={swatches}
                        />
                        <EraseSwitch checked={state.waterErase} onChange={(waterErase) => onChange({ waterErase })} />
                        <SizeSlider {...props} />
                        <DensitySlider {...props} />
                    </>
                );
            case 'world-fx':
                return (
                    <>
                        <SwatchPicker
                            label={t('fx.label')}
                            options={WORLD_FX_CHANNELS.map((id) => ({ id, name: t(`fx.names.${id}`) }))}
                            value={state.fx}
                            onSelect={(fx) => onChange({ fx })}
                            swatches={swatches}
                        />
                        <EraseSwitch checked={state.fxErase} onChange={(fxErase) => onChange({ fxErase })} />
                        <SizeSlider {...props} />
                        <DensitySlider {...props} />
                    </>
                );
            case 'world-land-stamps':
                return <WorldLandStampPanel {...props} style={style} look={look} swatches={swatches} />;
            case 'world-sea-stamps':
                return <WorldSeaStampPanel {...props} style={style} />;
            case 'label':
                return <WorldLabelPanel {...props} />;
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
            <HudChipTabs
                ariaLabel={t('map.look.label')}
                items={LOOKS.map((key) => ({
                    key,
                    label: t(`map.look.${key}`),
                    active: look === key,
                    onSelect: () => api.updateScene({ stampLook: key }),
                }))}
            />
            {paintedLook && (
                <HudChipTabs
                    ariaLabel={t('map.tone.label')}
                    items={TONES.map((key) => ({
                        key,
                        label: t(`map.tone.${key}`),
                        active: tone === key,
                        onSelect: () => api.updateScene({ atlasTone: key }),
                    }))}
                />
            )}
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
