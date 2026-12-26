'use client';

import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';
import { SaveTallyOnFail } from './SaveTallyOnFail';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { SaveTally } from '@/lib/utils/abilities/schema';

type SaveEndsValue = { ability: string; tally?: SaveTally };

const DEFAULT_TALLY: SaveTally = { successes: 3, failures: 3 };

export function SaveEndsField({
    id,
    value,
    onChange,
}: FieldProps<SaveEndsValue | undefined>) {
    const tg = useTranslations('gameTerms.abilities');

    const te = useTranslations('abilityEditor.fields');

    const tally = value?.tally;

    const withoutTally = (v: SaveEndsValue): SaveEndsValue => {
        const { tally: _tally, ...rest } = v;

        return rest;
    };

    const patchTally = (next: Partial<SaveTally>) =>
        value &&
        onChange({ ...value, tally: { ...DEFAULT_TALLY, ...tally, ...next } });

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
                    <SaveTallyOnFail
                        rows={tally.onFail ?? []}
                        onChange={(next) =>
                            patchTally({
                                onFail: next.length ? next : undefined,
                            })
                        }
                    />
                </div>
            )}
        </div>
    );
}
