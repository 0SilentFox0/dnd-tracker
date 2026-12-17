'use client';

import { useEffect, useId, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import { HudToggleChip } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SwitchField } from '@/components/ui/switch-field';
import type { MapGenerator } from '@/lib/hooks/battle-maps/useMapGenerator';
import {
    GEN_BIOMES,
    GEN_DENSITIES,
    GEN_SEED_MAX,
    GEN_SIDE,
    GEN_SITES,
    GEN_TIMES,
    type GenAdjustment,
    type GenBiome,
} from '@/lib/utils/battle/map-art/generate';

function useReplayPop(selector: string, trigger: string) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!trigger) return;

        ref.current?.querySelectorAll(selector).forEach((el) => {
            el.classList.remove('motion-pop');
            void (el as HTMLElement).offsetWidth;
            el.classList.add('motion-pop');
        });
    }, [selector, trigger]);

    return ref;
}

function ChipGroup<T extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: T;
    options: {
        id: T;
        label: string;
        pop?: boolean;
    }[];
    onChange: (id: T) => void;
}) {
    const labelId = useId();

    const groupRef = useReplayPop(
        '[data-pop]',
        options
            .filter((o) => o.pop)
            .map((o) => o.id)
            .join()
    );

    return (
        <div className="space-y-1.5">
            <span id={labelId} className="hud-label block">
                {label}
            </span>
            <div
                ref={groupRef}
                role="group"
                aria-labelledby={labelId}
                className="flex flex-wrap gap-1.5"
            >
                {options.map((o) => (
                    <HudToggleChip
                        key={o.id}
                        active={value === o.id}
                        data-pop={o.pop ? '' : undefined}
                        onClick={() => onChange(o.id)}
                    >
                        {o.label}
                    </HudToggleChip>
                ))}
            </div>
        </div>
    );
}

function adjustmentText(
    t: ReturnType<typeof useTranslations<'maps.generator'>>,
    a: GenAdjustment,
    biome: GenBiome
): string {
    switch (a.field) {
        case 'road':
            return t('adjusted.road');
        case 'biome':
            return t('adjusted.biome', { biome: t(`biomes.${a.to}`) });
        case 'site':
            return a.reason === 'road'
                ? t('adjusted.siteRoad')
                : t('adjusted.siteBiome', { biome: t(`biomes.${biome}`) });
    }
}

export function GeneratorFields({ generator }: { generator: MapGenerator }) {
    const t = useTranslations('maps.generator');

    const id = useId();

    const { params, size, adjusted, actions } = generator;

    const changed = (field: GenAdjustment['field']) =>
        adjusted.some((a) => a.field === field);

    const roadRef = useReplayPop(
        '[data-slot="switch-field"]',
        changed('road') ? 'road' : ''
    );

    const adjustedBiome = adjusted.find((a) => a.field === 'biome')?.to;

    return (
        <div className="space-y-4">
            <ChipGroup
                label={t('labels.biome')}
                value={params.biome}
                options={GEN_BIOMES.map((b) => ({
                    id: b,
                    label: t(`biomes.${b}`),
                    pop: b === adjustedBiome,
                }))}
                onChange={(biome) => actions.patch({ biome })}
            />
            {size.editable && (
                <div className="grid grid-cols-2 gap-3">
                    {(['cols', 'rows'] as const).map((side) => (
                        <div key={side} className="space-y-1.5">
                            <Label htmlFor={`${id}-${side}`}>{t(side)}</Label>
                            <BoundedNumberInput
                                id={`${id}-${side}`}
                                value={size.dims[side]}
                                min={GEN_SIDE.min}
                                max={GEN_SIDE.max}
                                onCommit={(n) => actions.setDims({ [side]: n })}
                            />
                        </div>
                    ))}
                </div>
            )}
            <ChipGroup
                label={t('labels.site')}
                value={params.site}
                options={GEN_SITES.map((s) => ({
                    id: s,
                    label: t(`sites.${s}`),
                    pop: s === 'none' && changed('site'),
                }))}
                onChange={(site) => actions.patch({ site })}
            />
            <div role="status" className="text-sm text-hud-ink empty:m-0">
                {adjusted.map((a) => (
                    <p key={a.field}>{adjustmentText(t, a, params.biome)}</p>
                ))}
            </div>
            <ChipGroup
                label={t('density.label')}
                value={params.density}
                options={GEN_DENSITIES.map((d) => ({
                    id: d,
                    label: t(`density.${d}`),
                }))}
                onChange={(density) => actions.patch({ density })}
            />
            <div className="space-y-2">
                <SwitchField
                    id={`${id}-water`}
                    label={t('water')}
                    checked={params.water}
                    onCheckedChange={(water) => actions.patch({ water })}
                />
                <div ref={roadRef}>
                    <SwitchField
                        id={`${id}-road`}
                        label={t('road')}
                        checked={params.road}
                        onCheckedChange={(road) => actions.patch({ road })}
                    />
                </div>
            </div>
            <ChipGroup
                label={t('time.label')}
                value={params.timeOfDay}
                options={GEN_TIMES.map((x) => ({
                    id: x,
                    label: t(`time.${x}`),
                }))}
                onChange={(timeOfDay) => actions.patch({ timeOfDay })}
            />
            <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <Label htmlFor={`${id}-seed`}>{t('seed')}</Label>
                    <BoundedNumberInput
                        id={`${id}-seed`}
                        value={params.seed}
                        min={0}
                        max={GEN_SEED_MAX}
                        onCommit={actions.setSeed}
                    />
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={actions.regenerate}
                >
                    <Dices aria-hidden="true" className="mr-2 h-4 w-4" />
                    {t('regenerate')}
                </Button>
            </div>
        </div>
    );
}
