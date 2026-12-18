'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { MountainSnow, Trees } from 'lucide-react';

import { DensitySlider,type PanelProps, SizeSlider } from './WorldPanelParts';
import { isNatureBrush } from './WorldStampTools';

import { HudButton, HudToolTile } from '@/components/hud';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { NATURE_BRUSHES } from '@/lib/constants/terrain/world-channels';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';
import { landSymbols, seaSymbols } from '@/lib/utils/terrain/world/symbols';
import type { TerrainStyle } from '@/types/terrain';

const NATURE_ICONS = { forest: Trees, mount: MountainSnow };

function SymbolTile({ style, type, active, onSelect }: {
    style: TerrainStyle;
    type: string;
    active: boolean;
    onSelect(): void;
}) {
    const tDynamic = useTranslator('terrain');

    const thumb = stampVariants(style, type)[0];

    const name = tDynamic(`stamps.${type}`);

    return (
        <HudButton
            aria-label={name}
            aria-pressed={active}
            title={name}
            onClick={onSelect}
            className={cn(
                'ds-interactive relative aspect-square min-w-0 rounded-lg border p-0.5',
                active ? 'border-hud-accent ring-1 ring-hud-accent' : 'border-hud-line'
            )}
        >
            {thumb && <Image src={thumb} alt="" fill sizes="64px" className="object-contain p-0.5" />}
        </HudButton>
    );
}

export function WorldLandStampPanel(props: PanelProps & { style: TerrainStyle }) {
    const { state, onChange, style } = props;

    const t = useTranslations('terrain.world.stamps');

    return (
        <div className="flex flex-col gap-3">
            <div role="group" aria-label={t('land')} className="grid grid-cols-4 gap-1.5">
                {NATURE_BRUSHES.map((id) => (
                    <HudToolTile
                        key={id}
                        variant="compact"
                        icon={NATURE_ICONS[id]}
                        label={{ name: t(`nature.${id}`) }}
                        state={{ active: state.landStamp === id }}
                        onClick={() => onChange({ landStamp: id })}
                    />
                ))}
                {landSymbols(style).map((type) => (
                    <SymbolTile
                        key={type}
                        style={style}
                        type={type}
                        active={state.landStamp === type}
                        onSelect={() => onChange({ landStamp: type })}
                    />
                ))}
            </div>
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
        <div role="group" aria-label={t('sea')} className="grid grid-cols-4 gap-1.5">
            {types.map((type) => (
                <SymbolTile
                    key={type}
                    style={style}
                    type={type}
                    active={current === type}
                    onSelect={() => onChange({ seaStamp: type })}
                />
            ))}
        </div>
    );
}
