'use client';

import { useTranslations } from 'next-intl';

import { labelOptions } from '../label-options';
import type { SaveFieldsProps } from './SaveFields';

import { DEFAULT_CONDITION } from '@/components/abilities/editor/ConditionEditor';
import { ConditionField } from '@/components/abilities/fields/ConditionField';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type SaveResolution,
    setSaveExtra,
} from '@/lib/utils/spells/editor/target-filter';

type SaveModeRow = NonNullable<SaveResolution['saveModeIf']>[number];

const MAX_ROWS = 3;

const MODES: SaveModeRow['mode'][] = ['advantage', 'disadvantage', 'autoFail'];

export function SaveModeRows({ resolution, onChange, id }: SaveFieldsProps) {
    const t = useTranslator();

    const tp = useTranslations('spellEditor.power');

    const rows = resolution.saveModeIf ?? [];

    const setRows = (next: SaveModeRow[]) =>
        onChange(setSaveExtra(resolution, { saveModeIf: next }));

    const patchRow = (i: number, patch: Partial<SaveModeRow>) =>
        setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

    return (
        <>
            {rows.map((row, i) => (
                <div
                    key={i}
                    className="col-span-2 flex flex-wrap items-center gap-2"
                >
                    <ConditionField
                        id={id(`save-mode-if-${i}`)}
                        value={row.if}
                        onChange={(c) =>
                            patchRow(i, { if: c ?? DEFAULT_CONDITION })
                        }
                        meta={{
                            name: 'if',
                            input: 'condition',
                            label: tp('saveModeIf'),
                        }}
                    />
                    <SelectField
                        id={id(`save-mode-${i}`)}
                        value={row.mode}
                        onValueChange={(mode) =>
                            patchRow(i, { mode: mode as SaveModeRow['mode'] })
                        }
                        options={labelOptions(
                            t,
                            MODES,
                            'spellEditor.power.saveModes'
                        )}
                    />
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    >
                        {tp('saveModeRemove')}
                    </Button>
                </div>
            ))}
            {rows.length < MAX_ROWS && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="col-span-2 justify-self-start"
                    onClick={() =>
                        setRows([
                            ...rows,
                            { if: DEFAULT_CONDITION, mode: 'disadvantage' },
                        ])
                    }
                >
                    {tp('saveModeAdd')}
                </Button>
            )}
        </>
    );
}
