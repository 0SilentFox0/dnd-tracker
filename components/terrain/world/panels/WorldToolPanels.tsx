'use client';

import { useTranslations } from 'next-intl';

import { WorldLabelPanel } from './WorldLabelPanel';
import { WorldObjectPanel } from './WorldObjectPanel';
import { BrushBlock, type PanelProps, SwatchPicker } from './WorldPanelParts';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/panel/SwatchTile';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import {
    GROUND_CHANNELS,
    stampLookOf,
    WATER_CHANNELS,
    WORLD_FX_CHANNELS,
    worldScaleOf,
} from '@/lib/constants/terrain/world-channels';
import { type TerrainEditorApi, useWorldSwatches } from '@/lib/hooks/terrain';
import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import { landObjectTypes } from '@/lib/utils/terrain/world/object-types';
import { forestSprite } from '@/lib/utils/terrain/world/swatch-sprites';

const GROUND_IDS = ['grass', ...GROUND_CHANNELS] as const;

/** Grounds that the schematic colour look does not draw. */
const NOT_SCHEMATIC: readonly string[] = ['necrotic', 'cave'];

const SHAPES = ['shape-land', 'shape-sea'] as const;

const TOOL_SWATCHES: Record<string, readonly WorldSwatchId[]> = {
    'world-shape': SHAPES,
    'world-ground': GROUND_IDS,
    'world-water': WATER_CHANNELS,
    'world-fx': WORLD_FX_CHANNELS,
};

export function WorldToolPanels({ api, ...base }: Omit<PanelProps, 'sceneSize'> & { api: TerrainEditorApi }) {
    const t = useTranslations('terrain.world');

    const { state, onChange } = base;

    const props: PanelProps = { ...base, sceneSize: api.scene.size };

    const style = api.scene.style;

    const scale = worldScaleOf(api.scene);

    const look = stampLookOf(api.scene);

    const schematic = style === 'color' && look !== 'painted';

    const symbolThumb = stampVariants(style, landObjectTypes(style, look).find((x) => x.id === 'castle')?.stamps[0] ?? '')[0];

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
                            style={style}
                        />
                        <BrushBlock panel={props} density={false} />
                    </>
                );
            case 'world-ground':
                return (
                    <>
                        <SwatchPicker
                            label={t('ground.label')}
                            options={GROUND_IDS.filter((id) => !schematic || !NOT_SCHEMATIC.includes(id)).map((id) => ({ id, name: t(`ground.names.${id}`) }))}
                            value={state.ground}
                            onSelect={(ground) => onChange({ ground })}
                            swatches={swatches}
                            style={style}
                        />
                        <BrushBlock panel={props} />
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
                            style={style}
                        />
                        <BrushBlock panel={props} erase={{ value: state.waterErase, onChange: (waterErase) => onChange({ waterErase }) }} />
                    </>
                );
            case 'world-fx':
                return (
                    <>
                        <SwatchPicker
                            label={t('fx.weather')}
                            options={WORLD_FX_CHANNELS.map((id) => ({ id, name: t(`fx.names.${id}`) }))}
                            value={state.fx}
                            onSelect={(fx) => onChange({ fx })}
                            swatches={swatches}
                            style={style}
                        />
                        <BrushBlock panel={props} erase={{ value: state.fxErase, onChange: (fxErase) => onChange({ fxErase }) }} />
                    </>
                );
            case 'world-land-stamps':
                return <WorldObjectPanel key="land" {...props} kind="land" style={style} look={look} />;
            case 'world-sea-stamps':
                return <WorldObjectPanel key="sea" {...props} kind="sea" style={style} look={look} />;
            case 'label':
                return <WorldLabelPanel {...props} />;
            case 'world-erase':
                return (
                    <>
                        <SwatchGrid label={t('erase.label')} cols={2}>
                            <SwatchTile
                                toggle
                                label={t('erase.symbols')}
                                active={state.eraseSymbols}
                                onSelect={() => onChange({ eraseSymbols: !state.eraseSymbols })}
                                art={{ src: symbolThumb }}
                            />
                            <SwatchTile
                                toggle
                                label={t('erase.nature')}
                                active={state.eraseNature}
                                onSelect={() => onChange({ eraseNature: !state.eraseNature })}
                                art={{ src: forestSprite(style) }}
                            />
                        </SwatchGrid>
                        <BrushBlock panel={props} density={false} />
                    </>
                );
            default:
                return null;
        }
    })();

    return <div className="flex flex-col gap-3">{tool}</div>;
}
