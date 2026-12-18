'use client';

import { type ReactNode, useId } from 'react';
import { useTranslations } from 'next-intl';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { SwitchField } from '@/components/ui/switch-field';
import { refScale } from '@/lib/constants/terrain/world-channels';
import { WORLD_BRUSH_REF_RADIUS, type WorldToolsState } from '@/lib/hooks/terrain';
import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';

export interface PanelProps {
    state: WorldToolsState;
    onChange(patch: Partial<WorldToolsState>): void;
    sceneSize: { w: number; h: number };
}

export function SizeSlider({ state, onChange, sceneSize }: PanelProps) {
    const t = useTranslations('terrain.world.panel');

    const id = useId();

    const k = refScale(sceneSize, state.worldScale);

    return (
        <div className="flex flex-col gap-1">
            <Label htmlFor={id} className="hud-label">
                {t('size')}
            </Label>
            <Slider
                id={id}
                min={WORLD_BRUSH_REF_RADIUS.min}
                max={WORLD_BRUSH_REF_RADIUS.max}
                step={1}
                value={Math.round(state.size * k)}
                onValueChange={(value) => onChange({ size: value / k })}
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

export function EraseSwitch({
    checked,
    onChange,
    label,
}: {
    checked: boolean;
    onChange(value: boolean): void;
    label?: string;
}) {
    const t = useTranslations('terrain.world.panel');

    const id = useId();

    return <SwitchField id={id} label={label ?? t('erase')} checked={checked} onCheckedChange={onChange} />;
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
