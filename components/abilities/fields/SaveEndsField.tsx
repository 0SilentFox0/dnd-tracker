'use client';

import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/i18n/use-translator';
import { conditionKeysAll } from '@/lib/utils/abilities/registry/labels';
import type { SaveTally } from '@/lib/utils/abilities/schema';

type SaveEndsValue = { ability: string; tally?: SaveTally };

const DEFAULT_TALLY: SaveTally = { successes: 3, failures: 3 };

const MAX_ON_FAIL = 2;

const num = (raw: string): number | undefined =>
    raw === '' ? undefined : Number(raw);

export function SaveEndsField({
    id,
    value,
    onChange,
}: FieldProps<SaveEndsValue | undefined>) {
    const tg = useTranslations('gameTerms.abilities');

    const te = useTranslations('abilityEditor.fields');

    const tc = useTranslations('common.actions');

    const tr = useTranslator('abilityRegistry');

    const tally = value?.tally;

    const withoutTally = (v: SaveEndsValue): SaveEndsValue => {
        const { tally: _tally, ...rest } = v;

        return rest;
    };

    const patchTally = (next: Partial<SaveTally>) =>
        value &&
        onChange({ ...value, tally: { ...DEFAULT_TALLY, ...tally, ...next } });

    const onFail = tally?.onFail ?? [];

    const setOnFail = (next: NonNullable<SaveTally['onFail']>) =>
        patchTally({ onFail: next.length ? next : undefined });

    const conditionOptions = conditionKeysAll().map((key) => ({
        value: key,
        label: tr(`options.condition.${key}`),
    }));

    return (
        <div className="space-y-2">
            <SelectField
                id={id}
                value={value?.ability ?? ''}
                options={ABILITY_KEYS.map((key) => ({
                    value: key,
                    label: tg(`${key}.label`),
                }))}
                allowNone
                noneLabel="—"
                onValueChange={(v) =>
                    onChange(
                        v === '' ? undefined : { ...(value ?? {}), ability: v }
                    )
                }
            />
            {value && (
                <Label
                    variant="plain"
                    className="flex items-center gap-2 text-xs"
                >
                    <Checkbox
                        checked={!!tally}
                        onCheckedChange={(c) =>
                            onChange(
                                c
                                    ? { ...value, tally: DEFAULT_TALLY }
                                    : withoutTally(value)
                            )
                        }
                    />
                    {te('saveTally')}
                </Label>
            )}
            {tally && (
                <div className="space-y-2">
                    <div className="flex gap-2">
                        <NumberInput
                            min={1}
                            max={5}
                            emptyValue={DEFAULT_TALLY.successes}
                            aria-label={te('saveTallySuccesses')}
                            placeholder={te('saveTallySuccesses')}
                            value={tally.successes}
                            onChange={(successes) => patchTally({ successes })}
                        />
                        <NumberInput
                            min={1}
                            max={5}
                            emptyValue={DEFAULT_TALLY.failures}
                            aria-label={te('saveTallyFailures')}
                            placeholder={te('saveTallyFailures')}
                            value={tally.failures}
                            onChange={(failures) => patchTally({ failures })}
                        />
                    </div>
                    {onFail.map((row, i) =>
                        'leaveMap' in row ? (
                            <div key={i} className="flex items-center gap-2">
                                <span className="flex-1 text-sm">
                                    {tr('summary.effects.tallyBanish')}
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    aria-label={tc('remove')}
                                    onClick={() =>
                                        setOnFail(
                                            onFail.filter((_, j) => j !== i)
                                        )
                                    }
                                >
                                    ×
                                </Button>
                            </div>
                        ) : (
                            <div key={i} className="flex gap-2">
                                <SelectField
                                    aria-label={te('saveTallyOnFail')}
                                    value={row.condition}
                                    options={conditionOptions}
                                    onValueChange={(condition) =>
                                        setOnFail(
                                            onFail.map((r, j) =>
                                                j === i && 'condition' in r
                                                    ? { ...r, condition }
                                                    : r
                                            )
                                        )
                                    }
                                />
                                <Input
                                    type="number"
                                    min={1}
                                    aria-label={te('saveTallyRounds')}
                                    placeholder={te('saveTallyRounds')}
                                    value={row.rounds ?? ''}
                                    onChange={(e) =>
                                        setOnFail(
                                            onFail.map((r, j) =>
                                                j === i && 'condition' in r
                                                    ? {
                                                          condition:
                                                              r.condition,
                                                          ...(num(
                                                              e.target.value
                                                          ) !== undefined && {
                                                              rounds: num(
                                                                  e.target.value
                                                              ),
                                                          }),
                                                      }
                                                    : r
                                            )
                                        )
                                    }
                                />
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    aria-label={tc('remove')}
                                    onClick={() =>
                                        setOnFail(
                                            onFail.filter((_, j) => j !== i)
                                        )
                                    }
                                >
                                    ×
                                </Button>
                            </div>
                        )
                    )}
                    {onFail.length < MAX_ON_FAIL && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                setOnFail([
                                    ...onFail,
                                    { condition: conditionOptions[0].value },
                                ])
                            }
                        >
                            + {te('saveTallyOnFail')}
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
