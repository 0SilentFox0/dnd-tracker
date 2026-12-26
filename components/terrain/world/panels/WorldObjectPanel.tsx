'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Brush, ChevronLeft, Shuffle } from 'lucide-react';

import { DensitySlider, type PanelProps, SizeSlider } from './WorldPanelParts';

import { HudButton } from '@/components/hud';
import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/panel/SwatchTile';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { OBJECT_SCALE_RANGE } from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { defaultPick, landObjectTypes, type ObjectPick, type ObjectType, resolveChoice, seaObjectTypes } from '@/lib/utils/terrain/world/object-types';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

type Props = PanelProps & { kind: 'land' | 'sea'; style: TerrainStyle; look: StampLook };

function ObjectSizeSlider({ state, onChange }: PanelProps) {
    const t = useTranslations('terrain.world.stamps');

    const id = useId();

    return (
        <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={id} className="hud-label">
                    {t('objectSize')}
                </Label>
                <span className="text-xs tabular-nums text-hud-muted">{Math.round(state.objectScale * 100)}%</span>
            </div>
            <Slider
                id={id}
                min={OBJECT_SCALE_RANGE.min}
                max={OBJECT_SCALE_RANGE.max}
                step={0.05}
                value={state.objectScale}
                onValueChange={(objectScale) => onChange({ objectScale })}
            />
        </div>
    );
}

function KindGrid({ type, pick, style, onPick }: { type: ObjectType; pick: ObjectPick; style: TerrainStyle; onPick(pick: ObjectPick): void }) {
    const t = useTranslations('terrain.world.stamps');

    const tDynamic = useTranslator('terrain');

    return (
        <SwatchGrid label={t('pickKind')}>
            {type.brush && <SwatchTile label={t('brush')} active={pick === 'brush'} onSelect={() => onPick('brush')} art={{ icon: Brush }} />}
            <SwatchTile label={t('random')} active={pick === 'random'} onSelect={() => onPick('random')} art={{ icon: Shuffle }} />
            {type.stamps.flatMap((stamp) =>
                stampVariants(style, stamp).map((src, v) => (
                    <SwatchTile
                        key={src}
                        label={`${tDynamic(`stamps.${stamp}`)} ${v + 1}`}
                        active={typeof pick === 'object' && pick.t === stamp && pick.v === v}
                        onSelect={() => onPick({ t: stamp, v })}
                        art={{ src, contain: true }}
                    />
                ))
            )}
        </SwatchGrid>
    );
}

/** Two steps: the type of object, then its kind (painted area, random or one picture). */
export function WorldObjectPanel({ kind, style, look, ...panel }: Props) {
    const { state, onChange } = panel;

    const t = useTranslations('terrain.world.stamps');

    const tDynamic = useTranslator('terrain');

    const [step, setStep] = useState<'type' | 'kind'>('type');

    const types = kind === 'land' ? landObjectTypes(style, look) : seaObjectTypes(style);

    const choice = resolveChoice(types, state[kind]);

    if (!choice) return <p className="text-sm text-hud-muted">{t('seaEmpty')}</p>;

    const { type, pick } = choice;

    const typeName = (id: string) => tDynamic(`world.stamps.types.${id}`);

    const openType = (next: ObjectType) => {
        if (next.id !== type.id) onChange({ [kind]: { type: next.id, pick: defaultPick(next) } });

        setStep('kind');
    };

    if (step === 'type')
        return (
            <section className="flex flex-col gap-1.5">
                <h3 className="hud-label">{t('pickType')}</h3>
                <SwatchGrid label={t('pickType')}>
                    {types.map((x) => (
                        <SwatchTile
                            key={x.id}
                            label={typeName(x.id)}
                            active={x.id === type.id}
                            onSelect={() => openType(x)}
                            art={{ src: stampVariants(style, x.stamps[0])[0], contain: true }}
                        />
                    ))}
                </SwatchGrid>
            </section>
        );

    return (
        <div className="flex flex-col gap-3">
            <HudButton
                aria-label={t('backToTypes')}
                title={t('backToTypes')}
                onClick={() => setStep('type')}
                className="ds-interactive flex items-center gap-1.5 rounded-lg border border-hud-line px-2 py-1.5 text-sm text-hud-ink"
            >
                <ChevronLeft className="size-4 shrink-0" aria-hidden />
                <span className="truncate font-medium">{typeName(type.id)}</span>
            </HudButton>
            {pick === 'brush' ? (
                <>
                    <SizeSlider {...panel} />
                    <DensitySlider {...panel} />
                    <p className="text-xs text-hud-muted">{t('brushHint')}</p>
                </>
            ) : (
                <ObjectSizeSlider {...panel} />
            )}
            <section className="flex flex-col gap-1.5">
                <h3 className="hud-label">{t('pickKind')}</h3>
                <KindGrid type={type} pick={pick} style={style} onPick={(next) => onChange({ [kind]: { type: type.id, pick: next } })} />
            </section>
        </div>
    );
}
