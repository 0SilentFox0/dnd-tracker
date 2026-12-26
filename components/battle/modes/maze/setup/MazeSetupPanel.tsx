'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { MazeGenerateFields } from '../dialogs/MazeGenerateFields';

import {
    TexturePalette,
    type TextureTarget,
} from '@/components/battle/map/look/TexturePalette';
import { ToggleRow } from '@/components/battle/setup/form/ToggleRow';
import { RangeRow } from '@/components/battle/setup/map/shared/RangeRow';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { MAZE_LIGHT_PRESETS } from '@/lib/constants/battle';
import { type MazeSetupForm, useMazeSetup } from '@/lib/hooks/battle/modes/maze';
import { useText } from '@/lib/i18n/react/use-text';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { BattleMapConfig } from '@/types/battle/grid';

const TARGETS = ['floor', 'wall'] as const;

const LAMP_PRESETS = Object.keys(
    MAZE_LIGHT_PRESETS
) as (keyof typeof MAZE_LIGHT_PRESETS)[];

const MAX_LAMPS = 8;

type Lamps = MazeSetupForm['lamps'];

function LampFields({
    lamps,
    onChange,
}: {
    lamps: Lamps;
    onChange: (patch: Partial<Lamps>) => void;
}) {
    const tLook = useTranslations('battleDm.look');

    const tMaps = useTranslator('maps');

    const title = tMaps('editor.art.lights');

    return (
        <div className="space-y-1.5">
            <Label>{title}</Label>
            <SelectField
                aria-label={title}
                value={lamps.preset}
                onValueChange={(preset) =>
                    onChange({ preset: preset as Lamps['preset'] })
                }
                options={LAMP_PRESETS.map((id) => ({
                    value: id,
                    label: tLook(id),
                }))}
            />
            <RangeRow
                id="maze-setup-lamps"
                label={`${title}: ${lamps.count}`}
                value={lamps.count}
                range={{ min: 0, max: MAX_LAMPS, step: 1 }}
                onChange={(count) => onChange({ count })}
            />
        </div>
    );
}

export function MazeSetupPanel({
    map,
    onChange,
}: {
    map: BattleMapConfig;
    onChange: (next: BattleMapConfig) => void;
}) {
    const t = useTranslations('battleDm.maze');

    const tLook = useTranslations('battleDm.look');

    const tMaps = useTranslator('maps');

    const text = useText();

    const {
        form,
        setForm,
        look,
        setLook,
        fillAll,
        nothingToFill,
        generate,
        setPlaceAll,
        error,
    } = useMazeSetup({ map, onChange });

    const [target, setTarget] = useState<TextureTarget>('floor');

    const generated = useRef(false);

    useEffect(() => {
        if (generated.current || map.maze?.walls.length || map.background)
            return;

        generated.current = true;
        generate();
    }, [map.maze, map.background, generate]);

    return (
        <div data-slot="maze-setup-panel" className="space-y-3">
            <MazeGenerateFields
                value={form}
                onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
            />
            <LampFields
                lamps={form.lamps}
                onChange={(patch) =>
                    setForm((f) => ({ ...f, lamps: { ...f.lamps, ...patch } }))
                }
            />
            <ToggleRow
                id="maze-place-all"
                label={t('setup.placeAll')}
                checked={!!form.placeAll}
                onChange={setPlaceAll}
            />
            <Button type="button" onClick={generate}>
                {t('generate.submit')}
            </Button>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {text(error)}
                </p>
            )}
            <div className="space-y-2">
                <HudSegmented
                    id="maze-setup-target"
                    label={tMaps('editor.art.floorMaterial')}
                    value={target}
                    onValueChange={setTarget}
                    options={TARGETS.map((value) => ({
                        value,
                        label:
                            value === 'floor'
                                ? tMaps('editor.art.floorMaterial')
                                : tLook(value),
                    }))}
                />
                <TexturePalette
                    target={target}
                    selected={
                        target === 'floor' ? String(look.floor) : look.wall
                    }
                    onSelect={(id) =>
                        setLook(
                            target === 'floor'
                                ? { floor: Number(id) }
                                : { wall: id }
                        )
                    }
                />
                {target === 'floor' && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={nothingToFill}
                        title={tLook('fillAllHint')}
                        onClick={fillAll}
                    >
                        {tLook('fillAll')}
                    </Button>
                )}
            </div>
        </div>
    );
}
