'use client';

import {
    SAVE_ABILITY_KEYS,
    SAVE_ON_SUCCESS_KEYS,
} from '../spell-form-defaults';
import type { TargetingValue } from './SpellTargetingFields';

import { DEFAULT_CONDITION } from '@/components/abilities/editor/ConditionEditor';
import { useErrorsUnder } from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { ConditionField } from '@/components/abilities/fields/ConditionField';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import type { AbilityKey } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/i18n/use-translator';
import { setSaveExtra } from '@/lib/utils/spells/editor/target-filter';

export function SpellResolutionFields({
    value,
    onChange,
    options,
    id,
}: {
    value: TargetingValue;
    onChange: (value: TargetingValue) => void;
    options: { value: string; label: string }[];
    id: (name: string) => string;
}) {
    const t = useTranslator();

    const { resolution } = value;

    const errors = useErrorsUnder('resolution');

    const tp = (key: string) => t(`spellEditor.power.${key}`);

    const optionsOf = (keys: string[], prefix: string) =>
        keys.map((k) => ({ value: k, label: t(`${prefix}.${k}`) }));

    return (
        <>
            <div className="col-span-2">
                <Label htmlFor={id('resolution')}>{tp('check')}</Label>
                <SelectField
                    id={id('resolution')}
                    value={resolution.kind}
                    onValueChange={(kind) =>
                        onChange({
                            ...value,
                            resolution:
                                kind === 'save'
                                    ? {
                                          kind,
                                          ability: 'dexterity',
                                          onSuccess: 'half',
                                      }
                                    : kind === 'attack'
                                      ? { kind }
                                      : kind === 'systemTest'
                                        ? { kind, test: '', onPass: 'none' }
                                        : { kind: 'auto' },
                        })
                    }
                    placeholder={tp('check')}
                    options={options}
                />
            </div>
            {resolution.kind === 'attack' && (
                <SwitchField
                    id={id('attack-half-on-miss')}
                    className="col-span-2"
                    label={tp('halfOnMiss')}
                    checked={!!resolution.halfOnMiss}
                    onCheckedChange={(on) =>
                        onChange({
                            ...value,
                            resolution: on
                                ? { kind: 'attack', halfOnMiss: true }
                                : { kind: 'attack' },
                        })
                    }
                />
            )}
            {resolution.kind === 'save' && (
                <>
                    <div>
                        <Label htmlFor={id('save-ability')}>
                            {tp('saveAbility')}
                        </Label>
                        <SelectField
                            id={id('save-ability')}
                            value={resolution.ability}
                            onValueChange={(ability) =>
                                onChange({
                                    ...value,
                                    resolution: {
                                        ...resolution,
                                        ability: ability as AbilityKey,
                                    },
                                })
                            }
                            placeholder={tp('saveAbility')}
                            options={SAVE_ABILITY_KEYS.map((k) => ({
                                value: k,
                                label: t(`gameTerms.abilities.${k}.label`),
                            }))}
                        />
                    </div>
                    <div>
                        <Label htmlFor={id('save-on-success')}>
                            {tp('onSuccess')}
                        </Label>
                        <SelectField
                            id={id('save-on-success')}
                            value={resolution.onSuccess}
                            onValueChange={(onSuccess) =>
                                onChange({
                                    ...value,
                                    resolution: {
                                        ...resolution,
                                        onSuccess: onSuccess as 'half' | 'none',
                                    },
                                })
                            }
                            placeholder={tp('onSuccess')}
                            options={optionsOf(
                                SAVE_ON_SUCCESS_KEYS,
                                'spells.saveOnSuccess'
                            )}
                        />
                    </div>
                    <SwitchField
                        id={id('save-breath')}
                        className="col-span-2"
                        label={tp('breathWeapon')}
                        checked={!!resolution.tags?.includes('breath')}
                        onCheckedChange={(on) => {
                            const { tags: _t, ...rest } = resolution;

                            onChange({
                                ...value,
                                resolution: on
                                    ? { ...rest, tags: ['breath'] }
                                    : rest,
                            });
                        }}
                    />
                    {(() => {
                        const imm = resolution.immunityAfterSave;

                        const unit =
                            imm?.hours !== undefined ? 'hours' : 'rounds';

                        const amount = imm?.hours ?? imm?.rounds ?? 1;

                        const setImm = (next: typeof imm) =>
                            onChange({
                                ...value,
                                resolution: setSaveExtra(resolution, {
                                    immunityAfterSave: next,
                                }),
                            });

                        return (
                            <div className="col-span-2 flex flex-wrap items-center gap-2">
                                <SwitchField
                                    id={id('save-immunity')}
                                    label={tp('saveImmunity')}
                                    checked={!!imm}
                                    onCheckedChange={(on) =>
                                        setImm(on ? { hours: 24 } : undefined)
                                    }
                                />
                                {imm && (
                                    <>
                                        <BoundedNumberInput
                                            id={id('save-immunity-amount')}
                                            min={1}
                                            max={unit === 'hours' ? 24 : 600}
                                            value={amount}
                                            onCommit={(n) =>
                                                setImm({ [unit]: n })
                                            }
                                            className="w-20"
                                        />
                                        <SelectField
                                            id={id('save-immunity-unit')}
                                            value={unit}
                                            onValueChange={(u) =>
                                                setImm({
                                                    [u]: Math.min(
                                                        amount,
                                                        u === 'hours' ? 24 : 600
                                                    ),
                                                })
                                            }
                                            options={optionsOf(
                                                ['rounds', 'hours'],
                                                'spellEditor.power.immunityUnits'
                                            )}
                                        />
                                    </>
                                )}
                            </div>
                        );
                    })()}
                    {(resolution.saveModeIf ?? []).map((row, i) => {
                        const rows = resolution.saveModeIf ?? [];

                        const setRows = (next: typeof rows) =>
                            onChange({
                                ...value,
                                resolution: setSaveExtra(resolution, {
                                    saveModeIf: next,
                                }),
                            });

                        return (
                            <div
                                key={i}
                                className="col-span-2 flex flex-wrap items-center gap-2"
                            >
                                <ConditionField
                                    id={id(`save-mode-if-${i}`)}
                                    value={row.if}
                                    onChange={(c) =>
                                        setRows(
                                            rows.map((r, j) =>
                                                j === i
                                                    ? {
                                                          ...r,
                                                          if:
                                                              c ??
                                                              DEFAULT_CONDITION,
                                                      }
                                                    : r
                                            )
                                        )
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
                                        setRows(
                                            rows.map((r, j) =>
                                                j === i
                                                    ? {
                                                          ...r,
                                                          mode: mode as
                                                              | 'advantage'
                                                              | 'disadvantage'
                                                              | 'autoFail',
                                                      }
                                                    : r
                                            )
                                        )
                                    }
                                    options={optionsOf(
                                        ['advantage', 'disadvantage', 'autoFail'],
                                        'spellEditor.power.saveModes'
                                    )}
                                />
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                        setRows(rows.filter((_, j) => j !== i))
                                    }
                                >
                                    {tp('saveModeRemove')}
                                </Button>
                            </div>
                        );
                    })}
                    {(resolution.saveModeIf?.length ?? 0) < 3 && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="col-span-2 justify-self-start"
                            onClick={() =>
                                onChange({
                                    ...value,
                                    resolution: setSaveExtra(resolution, {
                                        saveModeIf: [
                                            ...(resolution.saveModeIf ?? []),
                                            {
                                                if: DEFAULT_CONDITION,
                                                mode: 'disadvantage',
                                            },
                                        ],
                                    }),
                                })
                            }
                        >
                            {tp('saveModeAdd')}
                        </Button>
                    )}
                    <div className="col-span-2">
                        <FieldErrors
                            errors={errors}
                            testId="field-errors-resolution"
                        />
                    </div>
                </>
            )}
        </>
    );
}
