'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { TexturePalette, type TextureTarget } from './TexturePalette';

import { RangeRow } from '@/components/battle/setup/map/shared/RangeRow';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LOOK_LIMITS } from '@/lib/constants/battle';
import type {
    LookBrush,
    LookLightPresetId,
    LookTools,
} from '@/lib/hooks/battle';
import { useTranslator } from '@/lib/i18n/use-translator';

const BRUSHES = ['cell', 'zone', 'all'] as const satisfies readonly LookBrush[];

const BRUSH_KEYS = {
    cell: 'applyCell',
    zone: 'applyZone',
    all: 'applyAll',
} as const satisfies Record<LookBrush, string>;

const TARGETS = [
    'floor',
    'wall',
] as const satisfies readonly TextureTarget[];

const PRESETS = [
    'torch',
    'lantern',
    'moon',
] as const satisfies readonly LookLightPresetId[];

export function LookPanel({
    look,
    tool,
}: {
    look: Omit<LookTools, 'stroke'>;
    tool: 'paint' | 'light';
}) {
    const t = useTranslations('battleDm.look');

    const tMaps = useTranslator('maps');

    const [target, setTarget] = useState<TextureTarget>('floor');

    const { params, preset } = look.light;

    const lights = tool === 'light';

    return (
        <div className="space-y-3 text-xs">
            {!lights && (
                <section className="space-y-2">
                    <HudSegmented
                        id="look-target"
                        label={tMaps('editor.art.floorMaterial')}
                        value={target}
                        onValueChange={setTarget}
                        options={TARGETS.map((value) => ({
                            value,
                            label:
                                value === 'floor'
                                    ? tMaps('editor.art.floorMaterial')
                                    : t(value),
                        }))}
                    />
                    {target === 'floor' && (
                        <HudSegmented
                            id="look-brush"
                            label={t('applyZone')}
                            value={look.brush}
                            onValueChange={look.setBrush}
                            options={BRUSHES.map((value) => ({
                                value,
                                label: t(BRUSH_KEYS[value]),
                            }))}
                        />
                    )}
                    <TexturePalette
                        target={target}
                        selected={
                            target === 'floor'
                                ? String(look.floor)
                                : look.current.wall
                        }
                        onSelect={(id) =>
                            target === 'floor'
                                ? look.pickFloor(Number(id))
                                : look.pickWall(id)
                        }
                    />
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
            {!lights && (
                <Button size="sm" variant="outline" onClick={look.reset}>
                    {t('reset')}
                </Button>
            )}
        </div>
    );
}
