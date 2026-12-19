'use client';

import { type ReactNode, useId } from 'react';
import { useTranslations } from 'next-intl';
import { Eraser, Paintbrush } from 'lucide-react';

import { HudSegmented } from '@/components/hud';
import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { worldBrushRange, type WorldToolsState } from '@/lib/hooks/terrain';
import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';

export interface PanelProps {
    state: WorldToolsState;
    onChange(patch: Partial<WorldToolsState>): void;
    sceneSize: { w: number; h: number };
}

export function SizeSlider({ state, onChange, sceneSize }: PanelProps) {
    const t = useTranslations('terrain.world.panel');

    const id = useId();

    const range = worldBrushRange(sceneSize);

    return (
        <div className="flex flex-col gap-1">
            <Label htmlFor={id} className="hud-label">
                {t('size')}
            </Label>
            <Slider
                id={id}
                min={range.min}
                max={range.max}
                step={(range.max - range.min) / 100}
                value={state.size}
                onValueChange={(size) => onChange({ size })}
            />
        </div>
    );
}

export function DensitySlider({ state, onChange }: PanelProps) {
    const t = useTranslations('terrain.world.panel');

    const id = useId();

    return (
        <div className="flex flex-col gap-1">
            <Label htmlFor={id} className="hud-label">
                {t('density')}
            </Label>
            <Slider
                id={id}
                min={0.05}
                max={1}
                step={0.05}
                value={state.density}
                onValueChange={(density) => onChange({ density })}
            />
        </div>
    );
}

export function BrushBlock({
    panel,
    erase,
    density = true,
}: {
    panel: PanelProps;
    erase?: { value: boolean; onChange(value: boolean): void };
    density?: boolean;
}) {
    const t = useTranslations('terrain.world.brush');

    const id = useId();

    return (
        <div className="flex flex-col gap-3">
            {erase && (
                <div className="flex flex-col gap-1">
                    <span className="hud-label">{t('action')}</span>
                    <HudSegmented
                        id={id}
                        label={t('action')}
                        value={erase.value ? 'erase' : 'paint'}
                        onValueChange={(v) => erase.onChange(v === 'erase')}
                        options={[
                            { value: 'paint', label: t('paint'), icon: <Paintbrush className="size-4" aria-hidden /> },
                            { value: 'erase', label: t('erase'), icon: <Eraser className="size-4" aria-hidden /> },
                        ]}
                    />
                    <p className="text-xs text-hud-muted">{t('alt')}</p>
                </div>
            )}
            <SizeSlider {...panel} />
            {density && <DensitySlider {...panel} />}
        </div>
    );
}

export interface SwatchOption<T extends string> {
    id: T;
    name: string;
}

export function SwatchPicker<T extends WorldSwatchId>({
    label,
    options,
    value,
    onSelect,
    swatches,
    children,
}: {
    label: string;
    options: readonly SwatchOption<T>[];
    value: string;
    onSelect(id: T): void;
    swatches: Map<WorldSwatchId, string>;
    children?: ReactNode;
}) {
    return (
        <SwatchGrid label={label}>
            {options.map((option) => (
                <SwatchTile
                    key={option.id}
                    label={option.name}
                    active={value === option.id}
                    src={swatches.get(option.id)}
                    unoptimized
                    onSelect={() => onSelect(option.id)}
                />
            ))}
            {children}
        </SwatchGrid>
    );
}
