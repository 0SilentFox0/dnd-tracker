'use client';

import { TEST_OPTIONS } from '@/systems/wfrpmagic/ui/spells/ResistTestFields';

import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { AttributeEntry } from '@/lib/utils/spells/model/schema';
import { DIFFICULTY_KEYS } from '@/systems/wfrp/rules/public';

const AT = ['roundStart', 'roundEnd'] as const;

export function AttributeAdvanced({
    entry,
    index,
    patch,
    conditions,
    te,
}: {
    entry: AttributeEntry;
    index: number;
    patch(change: Partial<AttributeEntry>): void;
    conditions: SpellMagicFieldsProps['conditions'];
    te(key: string): string;
}) {
    const t = useTranslator();

    const id = (name: string) => `magic-attribute-${name}-${index}`;

    const tests = TEST_OPTIONS.map((o) => ({
        value: o.value,
        label: t(o.label),
    }));

    const conditionOptions = conditions.map((c) => ({
        value: c.key,
        label: te(`condition.${c.key}`),
    }));

    const { roundTest, resist } = entry;

    const onFail = roundTest?.onFail;

    const failValue =
        onFail === undefined
            ? ''
            : onFail === 'loseTurn'
              ? 'loseTurn'
              : 'condition' in onFail
                ? onFail.condition
                : '';

    const setRoundTest = (change: Partial<NonNullable<typeof roundTest>>) =>
        patch({
            roundTest: {
                test: 'endurance',
                at: 'roundStart',
                onFail: 'loseTurn',
                ...roundTest,
                ...change,
            },
        });

    return (
        <Disclosure
            className="col-span-2"
            summary={te('attributeAdvanced')}
        >
            <div className="grid grid-cols-2 gap-3 pt-2 [&>*]:min-w-0">
                <SwitchField
                    id={id('lock')}
                    label={te('attributeLock')}
                    checked={entry.lock === true}
                    onCheckedChange={(on) => patch({ lock: on || undefined })}
                />
                <SwitchField
                    id={id('break')}
                    label={te('attributeBreakOnDamage')}
                    checked={entry.breakOnDamage === true}
                    onCheckedChange={(on) =>
                        patch({ breakOnDamage: on || undefined })
                    }
                />
                <div>
                    <Label htmlFor={id('end-test')}>
                        {te('attributeEndTest')}
                    </Label>
                    <SelectField
                        id={id('end-test')}
                        value={entry.endTest ?? ''}
                        onValueChange={(v) =>
                            patch({ endTest: v || undefined })
                        }
                        allowNone
                        noneLabel={te('attributeNone')}
                        options={tests}
                    />
                </div>
                <div>
                    <Label htmlFor={id('strength')}>
                        {te('attributeStrength')}
                    </Label>
                    {typeof entry.strength === 'object' ? (
                        <div id={id('strength')} className="text-sm">
                            {entry.strength.formula}
                        </div>
                    ) : (
                        <BoundedNumberInput
                            id={id('strength')}
                            min={0}
                            max={100}
                            value={entry.strength ?? 0}
                            onCommit={(v) =>
                                patch({ strength: v || undefined })
                            }
                            className="w-24"
                        />
                    )}
                </div>
                <div>
                    <Label htmlFor={id('round-test')}>
                        {te('attributeRoundTest')}
                    </Label>
                    <SelectField
                        id={id('round-test')}
                        value={roundTest?.test ?? ''}
                        onValueChange={(v) =>
                            v
                                ? setRoundTest({ test: v })
                                : patch({ roundTest: undefined })
                        }
                        allowNone
                        noneLabel={te('attributeNone')}
                        options={tests}
                    />
                </div>
                {roundTest && (
                    <>
                        <div>
                            <Label htmlFor={id('round-at')}>
                                {te('attributeRoundAt')}
                            </Label>
                            <SelectField
                                id={id('round-at')}
                                value={roundTest.at}
                                onValueChange={(at) =>
                                    setRoundTest({
                                        at: at as (typeof AT)[number],
                                    })
                                }
                                options={AT.map((k) => ({
                                    value: k,
                                    label: te(`attributeAt_${k}`),
                                }))}
                            />
                        </div>
                        <div>
                            <Label htmlFor={id('round-difficulty')}>
                                {te('resistDifficulty')}
                            </Label>
                            <SelectField
                                id={id('round-difficulty')}
                                value={roundTest.difficulty ?? 'average'}
                                onValueChange={(difficulty) =>
                                    setRoundTest({ difficulty })
                                }
                                options={DIFFICULTY_KEYS.map((k) => ({
                                    value: k,
                                    label: t(`gameTerms.difficulty.${k}`),
                                }))}
                            />
                        </div>
                        <div>
                            <Label htmlFor={id('round-fail')}>
                                {te('attributeOnFail')}
                            </Label>
                            <SelectField
                                id={id('round-fail')}
                                value={failValue}
                                onValueChange={(v) =>
                                    setRoundTest({
                                        onFail:
                                            v === 'loseTurn' || !v
                                                ? 'loseTurn'
                                                : { condition: v },
                                    })
                                }
                                options={[
                                    {
                                        value: 'loseTurn',
                                        label: te('attributeLoseTurn'),
                                    },
                                    ...conditionOptions,
                                ]}
                            />
                        </div>
                    </>
                )}
                <div>
                    <Label htmlFor={id('resist')}>
                        {te('attributeResist')}
                    </Label>
                    <SelectField
                        id={id('resist')}
                        value={entry.resist?.test ?? ''}
                        onValueChange={(v) =>
                            patch({
                                resist: v
                                    ? { ...entry.resist, test: v }
                                    : undefined,
                            })
                        }
                        allowNone
                        noneLabel={te('attributeNone')}
                        options={tests}
                    />
                </div>
                {resist && (
                    <SwitchField
                        id={id('resist-wounded')}
                        label={te('attributeResistWounded')}
                        checked={resist.when === 'wounded'}
                        onCheckedChange={(on) =>
                            patch({
                                resist: {
                                    ...resist,
                                    when: on ? 'wounded' : undefined,
                                },
                            })
                        }
                    />
                )}
                <div>
                    <Label htmlFor={id('then')}>{te('attributeThen')}</Label>
                    <SelectField
                        id={id('then')}
                        value={entry.then?.condition ?? ''}
                        onValueChange={(v) =>
                            patch({
                                then: v
                                    ? { ...entry.then, condition: v }
                                    : undefined,
                            })
                        }
                        allowNone
                        noneLabel={te('attributeNone')}
                        options={conditionOptions}
                    />
                </div>
                <div>
                    <Label htmlFor={id('swap')}>{te('attributeSwap')}</Label>
                    <SelectField
                        id={id('swap')}
                        value={entry.ifState?.swap ?? ''}
                        onValueChange={(v) =>
                            patch({
                                ifState: v
                                    ? { condition: entry.condition, swap: v }
                                    : undefined,
                            })
                        }
                        allowNone
                        noneLabel={te('attributeNone')}
                        options={[
                            ...conditionOptions,
                            {
                                value: 'unconscious',
                                label: te('condition.unconscious'),
                            },
                        ]}
                    />
                </div>
            </div>
        </Disclosure>
    );
}
