'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { DEFAULT_MAZE_COUNTS, MazeCountsFields } from './MazeCountsFields';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import type {
    MazeReshuffleMode,
    MazeToolsActions,
} from '@/lib/hooks/battle/modes/maze';

const MODES = [
    'walls',
    'scatter',
    'tunnel',
] as const satisfies readonly MazeReshuffleMode[];

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: MazeToolsActions['reshuffle'];
}

export function MazeReshuffleDialog({ open, onOpenChange, onSubmit }: Props) {
    const t = useTranslations('battleDm.maze.reshuffle');

    const tActions = useTranslations('common.actions');

    const [mode, setMode] = useState<MazeReshuffleMode>('walls');

    const [counts, setCounts] = useState(DEFAULT_MAZE_COUNTS);

    const submit = () => {
        onSubmit(mode, counts);
        onOpenChange(false);
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('title'),
                description: t(`descriptions.${mode}`),
                size: 'sm',
            }}
            submit={{ label: t('submit') }}
            cancel={{ label: tActions('cancel') }}
            form={{ id: 'maze-reshuffle-form', className: 'space-y-4 py-2' }}
            onSubmit={submit}
        >
            <div className="space-y-1.5">
                <Label>{t('mode')}</Label>
                <SelectField
                    aria-label={t('mode')}
                    value={mode}
                    onValueChange={(v) => setMode(v as MazeReshuffleMode)}
                    options={MODES.map((value) => ({
                        value,
                        label: t(`modes.${value}`),
                    }))}
                />
            </div>
            {mode !== 'tunnel' && (
                <MazeCountsFields value={counts} onChange={setCounts} />
            )}
        </FormDialog>
    );
}
