'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { conditionKeysAll } from '@/lib/utils/abilities/registry/labels';
import type { SaveTally } from '@/lib/utils/abilities/schema';

type OnFail = NonNullable<SaveTally['onFail']>;

const MAX_ON_FAIL = 2;

const num = (raw: string): number | undefined =>
    raw === '' ? undefined : Number(raw);

interface SaveTallyOnFailProps {
    rows: OnFail;
    onChange(next: OnFail): void;
}

/** What happens when the failures of a save tally are reached */
export function SaveTallyOnFail({ rows, onChange }: SaveTallyOnFailProps) {
    const te = useTranslations('abilityEditor.fields');

    const tc = useTranslations('common.actions');

    const tr = useTranslator('abilityRegistry');

    const conditionOptions = conditionKeysAll().map((key) => ({
        value: key,
        label: tr(`options.condition.${key}`),
    }));

    const patchCondition = (
        i: number,
        patch: (
            row: Extract<OnFail[number], { condition: unknown }>
        ) => OnFail[number]
    ) =>
        onChange(
            rows.map((r, j) => (j === i && 'condition' in r ? patch(r) : r))
        );

    const remove = (i: number) => (
        <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={tc('remove')}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
        >
            ×
        </Button>
    );

    return (
        <>
            {rows.map((row, i) =>
                'leaveMap' in row ? (
                    <div key={i} className="flex items-center gap-2">
                        <span className="flex-1 text-sm">
                            {tr('summary.effects.tallyBanish')}
                        </span>
                        {remove(i)}
                    </div>
                ) : (
                    <div key={i} className="flex gap-2">
                        <SelectField
                            aria-label={te('saveTallyOnFail')}
                            value={row.condition}
                            options={conditionOptions}
                            onValueChange={(condition) =>
                                patchCondition(i, (r) => ({ ...r, condition }))
                            }
                        />
                        <Input
                            type="number"
                            min={1}
                            aria-label={te('saveTallyRounds')}
                            placeholder={te('saveTallyRounds')}
                            value={row.rounds ?? ''}
                            onChange={(e) => {
                                const rounds = num(e.target.value);

                                patchCondition(i, (r) => ({
                                    condition: r.condition,
                                    ...(rounds !== undefined && { rounds }),
                                }));
                            }}
                        />
                        {remove(i)}
                    </div>
                )
            )}
            {rows.length < MAX_ON_FAIL && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                        onChange([
                            ...rows,
                            { condition: conditionOptions[0].value },
                        ])
                    }
                >
                    + {te('saveTallyOnFail')}
                </Button>
            )}
        </>
    );
}
