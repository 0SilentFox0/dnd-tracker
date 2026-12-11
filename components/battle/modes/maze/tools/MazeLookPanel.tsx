'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import {
    MazeTexturePalette,
    type MazeTextureTarget,
} from './MazeTexturePalette';

import { RangeRow } from '@/components/battle/setup/map/shared/RangeRow';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAZE_LIMITS } from '@/lib/constants/battle';
import type {
    MazeBrush,
    MazeLightPresetId,
    MazeTools,
} from '@/lib/hooks/battle/modes/maze';
import { useTranslator } from '@/lib/i18n/use-translator';

const BRUSHES = ['cell', 'zone', 'all'] as const satisfies readonly MazeBrush[];

const BRUSH_KEYS = {
    cell: 'applyCell',
    zone: 'applyZone',
    all: 'applyAll',
} as const satisfies Record<MazeBrush, string>;

const TARGETS = [
    'floor',
    'wall',
] as const satisfies readonly MazeTextureTarget[];

const PRESETS = [
    'torch',
    'lantern',
    'moon',
] as const satisfies readonly MazeLightPresetId[];

export function MazeLookPanel({ tools }: { tools: MazeTools }) {
    const t = useTranslations('battleDm.maze.look');

    const tHints = useTranslations('battleDm.maze.hints');

    const tMaps = useTranslator('maps');

    const { look } = tools;

    const [target, setTarget] = useState<MazeTextureTarget>('floor');

    const { params, preset } = look.light;

    const lights = tools.state.tool === 'light';

    return (
        <div
            data-slot="maze-look-panel"
            className="pointer-events-auto max-h-[60vh] w-72 max-w-full space-y-3 overflow-y-auto rounded-lg border border-hud-rule bg-black/70 p-2 text-xs"
        >
            {!lights && (
                <section className="space-y-2">
                    <HudSegmented
                        id="maze-look-target"
                        label={t('floor')}
                        value={target}
                        onValueChange={setTarget}
                        options={TARGETS.map((value) => ({
                            value,
                            label: t(value),
                        }))}
                    />
                    {target === 'floor' && (
                        <HudSegmented
                            id="maze-look-brush"
                            label={t('applyZone')}
                            value={look.brush}
                            onValueChange={look.setBrush}
                            options={BRUSHES.map((value) => ({
                                value,
                                label: t(BRUSH_KEYS[value]),
                            }))}
                        />
                    )}
                    <MazeTexturePalette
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
                    <Label>{t('lights')}</Label>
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
                        id="maze-light-radius"
                        label={tMaps('editor.art.lightRadius', {
                            value: params.radius,
                        })}
                        value={params.radius}
                        range={{
                            min: 1,
                            max: MAZE_LIMITS.lightRadius,
                            step: 1,
                        }}
                        onChange={(radius) => look.light.set({ radius })}
                    />
                    <p className="text-hud-muted">{tHints('light')}</p>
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
