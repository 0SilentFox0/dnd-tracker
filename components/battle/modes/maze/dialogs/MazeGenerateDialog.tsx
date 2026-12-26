'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { DEFAULT_MAZE_COUNTS } from './MazeCountsFields';
import { MazeGenerateFields, type MazeGenerateValues } from './MazeGenerateFields';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import type { MazeGenerateInput } from '@/lib/hooks/battle/modes/maze';
import type { MazeDifficulty, MazeShape } from '@/types/battle/grid';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    difficulty: MazeDifficulty;
    shape: MazeShape;
    size: number;
    onSubmit: (input: MazeGenerateInput) => void;
}

const FORM_ID = 'maze-generate-form';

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

    const [values, setValues] = useState<MazeGenerateValues>({
        difficulty: initial,
        shape: initialShape,
        size: initialSize,
        ...DEFAULT_MAZE_COUNTS,
    });

    const { difficulty, shape, size, teleportPairs, fogPatches } = values;

    const [exit, setExit] = useState<MazeGenerateInput['exit']>('random');

    const resizing = size !== initialSize;

    const exitOptions: { value: MazeGenerateInput['exit']; label: string }[] = [
        { value: 'random', label: t('generate.exitRandom') },
        ...(resizing
            ? []
            : [{ value: 'pick' as const, label: t('generate.exitPick') }]),
    ];

    const submit = () => {
        onSubmit({
            difficulty,
            teleportPairs,
            fogPatches,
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
            <MazeGenerateFields
                value={values}
                onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
            />
            <div className="space-y-1.5">
                <Label>{t('generate.exit')}</Label>
                <SelectField
                    aria-label={t('generate.exit')}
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
