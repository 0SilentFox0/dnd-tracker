'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { DEFAULT_MAZE_COUNTS, MazeCountsFields } from './MazeCountsFields';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { MAZE_DIFFICULTIES, MAZE_LIMITS, MAZE_SHAPES } from '@/lib/constants/battle';
import type { MazeGenerateInput } from '@/lib/hooks/battle/modes/maze';
import type { MazeDifficulty, MazeShape } from '@/types/battle-grid';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    difficulty: MazeDifficulty;
    shape: MazeShape;
    size: number;
    onSubmit: (input: MazeGenerateInput) => void;
}

const FORM_ID = 'maze-generate-form';

const PRESETS = {
    short: { difficulty: 'easy', teleportPairs: 0, fogPatches: 0 },
    standard: { difficulty: 'medium', teleportPairs: 1, fogPatches: 2 },
    perilous: { difficulty: 'hard', teleportPairs: 2, fogPatches: 4 },
} as const;

export function MazeGenerateDialog({
    open,
    onOpenChange,
    difficulty: initial,
    shape: initialShape,
    size: initialSize,
    onSubmit,
}: Props) {
    const t = useTranslations('battleDm.maze');

    const tActions = useTranslations('common.actions');

    const difficultyOptions = MAZE_DIFFICULTIES.map((value) => ({
        value,
        label: t(`difficulty.${value}`),
    }));

    const [difficulty, setDifficulty] = useState(initial);

    const [shape, setShape] = useState(initialShape);

    const [size, setSize] = useState(initialSize);

    const [counts, setCounts] = useState(DEFAULT_MAZE_COUNTS);

    const [exit, setExit] = useState<MazeGenerateInput['exit']>('random');

    const resizing = size !== initialSize;

    const exitOptions: { value: MazeGenerateInput['exit']; label: string }[] = [
        { value: 'random', label: t('generate.exitRandom') },
        ...(resizing
            ? []
            : [{ value: 'pick' as const, label: t('generate.exitPick') }]),
    ];

    const presetOptions = [
        { value: 'short', label: t('generate.presets.short') },
        { value: 'standard', label: t('generate.presets.standard') },
        { value: 'perilous', label: t('generate.presets.perilous') },
    ];

    const applyPreset = (value: string) => {
        const preset = PRESETS[value as keyof typeof PRESETS];

        if (!preset) return;

        setDifficulty(preset.difficulty);
        setCounts({
            teleportPairs: preset.teleportPairs,
            fogPatches: preset.fogPatches,
        });
    };

    const submit = () => {
        onSubmit({
            difficulty,
            ...counts,
            exit: resizing ? 'random' : exit,
            shape,
            ...(resizing && { size }),
        });
        onOpenChange(false);
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                size: 'sm',
                title: t('generate.title'),
                description: t('generate.description'),
            }}
            submit={{ label: t('generate.submit') }}
            cancel={{ label: tActions('cancel') }}
            form={{ id: FORM_ID, className: 'space-y-4 py-2' }}
            onSubmit={submit}
        >
            <div className="space-y-1.5">
                <Label>{t('generate.preset')}</Label>
                <SelectField
                    value=""
                    onValueChange={applyPreset}
                    placeholder={t('generate.choosePreset')}
                    options={presetOptions}
                />
            </div>
            <div className="space-y-1.5">
                <Label>{t('generate.level')}</Label>
                <SelectField
                    value={difficulty}
                    onValueChange={(v) => setDifficulty(v as MazeDifficulty)}
                    options={difficultyOptions}
                />
            </div>
            <div className="space-y-1.5">
                <Label>{t('generate.shape')}</Label>
                <SelectField
                    value={shape}
                    onValueChange={(v) => setShape(v as MazeShape)}
                    options={MAZE_SHAPES.map((value) => ({
                        value,
                        label: t(`shapes.${value}`),
                    }))}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="maze-size">{t('generate.size')}</Label>
                <BoundedNumberInput
                    id="maze-size"
                    value={size}
                    min={MAZE_LIMITS.minSide}
                    max={MAZE_LIMITS.maxSide}
                    onCommit={setSize}
                />
            </div>
            <MazeCountsFields value={counts} onChange={setCounts} />
            <div className="space-y-1.5">
                <Label>{t('generate.exit')}</Label>
                <SelectField
                    value={exit}
                    onValueChange={(v) =>
                        setExit(v as MazeGenerateInput['exit'])
                    }
                    options={exitOptions}
                />
            </div>
        </FormDialog>
    );
}
