'use client';

import { useTranslations } from 'next-intl';

import { MazeCountsFields } from './MazeCountsFields';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { MAZE_DIFFICULTIES, MAZE_LIMITS, MAZE_SHAPES } from '@/lib/constants/battle';
import type { MazeDifficulty, MazeShape } from '@/types/battle-grid';

export interface MazeGenerateValues {
    difficulty: MazeDifficulty;
    shape: MazeShape;
    size: number;
    teleportPairs: number;
    fogPatches: number;
}

const PRESETS = {
    short: { difficulty: 'easy', teleportPairs: 0, fogPatches: 0 },
    standard: { difficulty: 'medium', teleportPairs: 1, fogPatches: 2 },
    perilous: { difficulty: 'hard', teleportPairs: 2, fogPatches: 4 },
} as const;

export function MazeGenerateFields({
    value,
    onChange,
}: {
    value: MazeGenerateValues;
    onChange: (patch: Partial<MazeGenerateValues>) => void;
}) {
    const t = useTranslations('battleDm.maze');

    const presetOptions = (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map(
        (key) => ({ value: key, label: t(`generate.presets.${key}`) })
    );

    const applyPreset = (key: string) => {
        const preset = PRESETS[key as keyof typeof PRESETS];

        if (preset) onChange(preset);
    };

    const activePreset =
        (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((key) => {
            const p = PRESETS[key];

            return (
                p.difficulty === value.difficulty &&
                p.teleportPairs === value.teleportPairs &&
                p.fogPatches === value.fogPatches
            );
        }) ?? '';

    return (
        <>
            <div className="space-y-1.5">
                <Label>{t('generate.preset')}</Label>
                <SelectField
                    aria-label={t('generate.preset')}
                    value={activePreset}
                    onValueChange={applyPreset}
                    placeholder={t('generate.choosePreset')}
                    options={presetOptions}
                />
            </div>
            <div className="space-y-1.5">
                <Label>{t('generate.level')}</Label>
                <SelectField
                    aria-label={t('generate.level')}
                    value={value.difficulty}
                    onValueChange={(v) =>
                        onChange({ difficulty: v as MazeDifficulty })
                    }
                    options={MAZE_DIFFICULTIES.map((key) => ({
                        value: key,
                        label: t(`difficulty.${key}`),
                    }))}
                />
            </div>
            <div className="space-y-1.5">
                <Label>{t('generate.shape')}</Label>
                <SelectField
                    aria-label={t('generate.shape')}
                    value={value.shape}
                    onValueChange={(v) => onChange({ shape: v as MazeShape })}
                    options={MAZE_SHAPES.map((key) => ({
                        value: key,
                        label: t(`shapes.${key}`),
                    }))}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="maze-size">{t('generate.size')}</Label>
                <BoundedNumberInput
                    id="maze-size"
                    value={value.size}
                    min={MAZE_LIMITS.minSide}
                    max={MAZE_LIMITS.maxSide}
                    onCommit={(size) => onChange({ size })}
                />
            </div>
            <MazeCountsFields
                value={value}
                onChange={(counts) => onChange(counts)}
            />
        </>
    );
}
