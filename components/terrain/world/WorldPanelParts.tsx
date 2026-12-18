'use client';

import { type ReactNode, useId } from 'react';
import { useTranslations } from 'next-intl';

import { HudToolTile } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { SwitchField } from '@/components/ui/switch-field';
import { refScale } from '@/lib/constants/terrain/world-channels';
import { WORLD_BRUSH_REF_RADIUS, type WorldToolsState } from '@/lib/hooks/terrain';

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

export interface ChannelTile<T extends string> {
    id: T;
    icon: PaletteIcon;
    name: string;
}

export function ChannelTiles<T extends string>({
    label,
    tiles,
    value,
    onSelect,
    children,
}: {
    label: string;
    tiles: readonly ChannelTile<T>[];
    value: string;
    onSelect(id: T): void;
    children?: ReactNode;
}) {
    return (
        <div role="group" aria-label={label} className="grid grid-cols-4 gap-1.5">
            {tiles.map((tile) => (
                <HudToolTile
                    key={tile.id}
                    variant="compact"
                    icon={tile.icon}
                    label={{ name: tile.name }}
                    state={{ active: value === tile.id }}
                    onClick={() => onSelect(tile.id)}
                />
            ))}
            {children}
        </div>
    );
}
