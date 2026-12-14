'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import { HudToggleChip } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SwitchField } from '@/components/ui/switch-field';
import type { MapGenerator } from '@/lib/hooks/battle-maps';
import {
    GEN_BIOMES,
    GEN_DENSITIES,
    GEN_SEED_MAX,
    GEN_SIDE,
    GEN_SITES,
    GEN_TIMES,
} from '@/lib/utils/battle/map-art/generate';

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
        disabled?: boolean;
        describedBy?: string;
    }[];
    onChange: (id: T) => void;
}) {
    const labelId = useId();

    return (
        <div className="space-y-1.5">
            <span id={labelId} className="hud-label block">
                {label}
            </span>
            <div
                role="group"
                aria-labelledby={labelId}
                className="flex flex-wrap gap-1.5"
            >
                {options.map((o) => (
                    <HudToggleChip
                        key={o.id}
                        active={value === o.id}
                        disabled={o.disabled}
                        aria-describedby={o.describedBy}
                        onClick={() => onChange(o.id)}
                    >
                        {o.label}
                    </HudToggleChip>
                ))}
            </div>
        </div>
    );
}

export function GeneratorFields({ generator }: { generator: MapGenerator }) {
    const t = useTranslations('maps.generator');

    const id = useId();

    const { params, size, sites, actions } = generator;

    return (
        <div className="space-y-4">
            <ChipGroup
                label={t('labels.biome')}
                value={params.biome}
                options={GEN_BIOMES.map((b) => ({
                    id: b,
                    label: t(`biomes.${b}`),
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
                    disabled: !sites[s],
                    describedBy:
                        s === 'village' && !sites.village
                            ? `${id}-village-hint`
                            : undefined,
                }))}
                onChange={(site) => actions.patch({ site })}
            />
            {!sites.village && (
                <p id={`${id}-village-hint`} className="text-sm text-hud-ink">
                    {t('villageHint')}
                </p>
            )}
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
                <SwitchField
                    id={`${id}-road`}
                    label={t('road')}
                    checked={params.road}
                    onCheckedChange={(road) => actions.patch({ road })}
                />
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
