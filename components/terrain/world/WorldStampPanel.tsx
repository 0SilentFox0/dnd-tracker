'use client';

import { useTranslations } from 'next-intl';

import { DensitySlider, type PanelProps, SizeSlider, SwatchPicker } from './WorldPanelParts';
import { isNatureBrush } from './WorldStampTools';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { NATURE_BRUSHES } from '@/lib/constants/terrain/world-channels';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import { landSymbols, seaSymbols } from '@/lib/utils/terrain/world/symbols';
import type { StampLook, TerrainStyle } from '@/types/terrain';

function SymbolTile({ style, type, active, onSelect }: {
    style: TerrainStyle;
    type: string;
    active: boolean;
    onSelect(): void;
}) {
    const tDynamic = useTranslator('terrain');

    const thumb = stampVariants(style, type)[0];

    const name = tDynamic(`stamps.${type}`);

    return <SwatchTile label={name} active={active} onSelect={onSelect} art={{ src: thumb }} />;
}

export function WorldLandStampPanel(
    props: PanelProps & { style: TerrainStyle; look: StampLook; swatches: Map<WorldSwatchId, string> }
) {
    const { state, onChange, style, look, swatches } = props;

    const t = useTranslations('terrain.world.stamps');

    return (
        <div className="flex flex-col gap-3">
            <SwatchPicker
                label={t('landObjects')}
                options={NATURE_BRUSHES.map((id) => ({ id, name: t(`nature.${id}`) }))}
                value={state.landStamp}
                onSelect={(landStamp) => onChange({ landStamp })}
                swatches={swatches}
                style={style}
            >
                {landSymbols(style, look).map((type) => (
                    <SymbolTile
                        key={type}
                        style={style}
                        type={type}
                        active={state.landStamp === type}
                        onSelect={() => onChange({ landStamp: type, landVariant: null })}
                    />
                ))}
            </SwatchPicker>
            {!isNatureBrush(state.landStamp) && stampVariants(style, state.landStamp).length > 1 && (
                <SwatchGrid label={t('variant')}>
                    {stampVariants(style, state.landStamp).map((src, i) => (
                        <SwatchTile
                            key={src}
                            label={`${t('variant')} ${i + 1}`}
                            active={state.landVariant === i}
                            onSelect={() => onChange({ landVariant: state.landVariant === i ? null : i })}
                            art={{ src: src }}
                        />
                    ))}
                </SwatchGrid>
            )}
            {isNatureBrush(state.landStamp) && (
                <>
                    <SizeSlider {...props} />
                    <DensitySlider {...props} />
                </>
            )}
        </div>
    );
}

export function WorldSeaStampPanel({ state, onChange, style }: PanelProps & { style: TerrainStyle }) {
    const t = useTranslations('terrain.world.stamps');

    const types = seaSymbols(style);

    if (types.length === 0) return <p className="text-sm text-hud-muted">{t('seaEmpty')}</p>;

    const current = types.includes(state.seaStamp) ? state.seaStamp : types[0];

    return (
        <SwatchGrid label={t('seaObjects')}>
            {types.map((type) => (
                <SymbolTile
                    key={type}
                    style={style}
                    type={type}
                    active={current === type}
                    onSelect={() => onChange({ seaStamp: type })}
                />
            ))}
        </SwatchGrid>
    );
}
