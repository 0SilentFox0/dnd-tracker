'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { TextureTarget } from './TexturePalette';

import { RangeRow } from '@/components/battle/setup/map/shared/RangeRow';
import { HudSegmented } from '@/components/hud';
import { FloorMaterialPicker } from '@/components/maps/editor/art/FloorMaterialPicker';
import { WallMaterialPicker } from '@/components/maps/editor/art/WallMaterialPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LOOK_LIMITS } from '@/lib/constants/battle';
import type {
    LookBrush,
    LookLightPresetId,
    LookToolKind,
    LookTools,
} from '@/lib/hooks/battle';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const BRUSHES = ['cell', 'zone'] as const satisfies readonly LookBrush[];

const BRUSH_KEYS = {
    cell: 'applyCell',
    zone: 'applyZone',
} as const satisfies Record<LookBrush, string>;

type LookMode = TextureTarget | 'lamps';

const MODES = ['floor', 'wall', 'lamps'] as const satisfies readonly LookMode[];

const PRESETS = [
    'torch',
    'lantern',
    'moon',
] as const satisfies readonly LookLightPresetId[];

export function LookPanel({
    look,
    tool,
    onToolChange,
}: {
    look: Omit<LookTools, 'stroke'>;
    tool: LookToolKind;
    onToolChange?: (tool: LookToolKind) => void;
}) {
    const t = useTranslations('battleDm.look');

    const tMaps = useTranslator('maps');

    const [target, setTarget] = useState<TextureTarget>('floor');

    const { params, preset } = look.light;

    const lights = tool === 'light';

    const { current } = look;

    const nothingToFill =
        look.floor === current.floor &&
        !current.paint &&
        !current.zones?.length;

    const paint = tool === 'paint';

    const mode: LookMode | null = lights ? 'lamps' : paint ? target : null;

    const pick = (next: LookMode) => {
        if (next === 'lamps') {
            onToolChange?.('light');

            return;
        }

        setTarget(next);
        onToolChange?.('paint');
    };

    return (
        <div className="space-y-3 text-xs">
            <HudSegmented
                id="look-mode"
                label={t('tabs')}
                value={mode}
                onValueChange={pick}
                options={MODES.map((value) => ({
                    value,
                    label:
                        value === 'floor'
                            ? tMaps('editor.art.floorMaterial')
                            : value === 'wall'
                              ? t('wall')
                              : tMaps('editor.art.lights'),
                }))}
            />
            {paint && (
                <section className="space-y-2">
                    {target === 'floor' && (
                        <HudSegmented
                            id="look-brush"
                            label={t('brush')}
                            value={look.brush}
                            onValueChange={look.setBrush}
                            options={BRUSHES.map((value) => ({
                                value,
                                label: t(BRUSH_KEYS[value]),
                            }))}
                        />
                    )}
                    {target === 'floor' ? (
                        <FloorMaterialPicker
                            selected={look.floor}
                            onSelect={look.pickFloor}
                        />
                    ) : (
                        <WallMaterialPicker
                            selected={look.current.wall}
                            onSelect={look.pickWall}
                        />
                    )}
                </section>
            )}
            {lights && (
                <section className="space-y-2">
                    <Label>{tMaps('editor.art.lights')}</Label>
                    <div className="flex flex-wrap gap-1.5">
                        {PRESETS.map((id) => (
                            <Button
                                key={id}
                                size="sm"
                                variant={preset === id ? 'default' : 'outline'}
                                aria-pressed={preset === id}
                                onClick={() => look.light.selectPreset(id)}
                            >
                                {t(id)}
                            </Button>
                        ))}
                    </div>
                    <RangeRow
                        id="look-light-radius"
                        label={tMaps('editor.art.lightRadius', {
                            value: params.radius,
                        })}
                        value={params.radius}
                        range={{
                            min: 1,
                            max: LOOK_LIMITS.lightRadius,
                            step: 1,
                        }}
                        onChange={(radius) => look.light.set({ radius })}
                    />
                    <p className="text-hud-muted">{t('lampHint')}</p>
                    <Label className="flex items-center gap-2">
                        {tMaps('editor.art.lightColor')}
                        <Input
                            type="color"
                            value={params.color}
                            onChange={(e) =>
                                look.light.set({ color: e.target.value })
                            }
                            className="h-10 w-16 cursor-pointer p-1"
                        />
                    </Label>
                </section>
            )}
            {paint && (
                <div className="flex flex-wrap gap-2">
                    {target === 'floor' && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={nothingToFill}
                            title={t('fillAllHint')}
                            onClick={look.fillAll}
                        >
                            {t('fillAll')}
                        </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={look.reset}>
                        {t('reset')}
                    </Button>
                </div>
            )}
        </div>
    );
}
