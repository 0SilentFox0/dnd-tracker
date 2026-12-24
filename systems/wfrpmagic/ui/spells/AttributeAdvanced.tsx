'use client';

import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import { SwitchField } from '@/components/ui/switch-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { AttributeEntry } from '@/lib/utils/spells/model/schema';
import { AttributeSelect } from '@/systems/wfrpmagic/ui/spells/AttributeSelect';
import { TEST_OPTIONS } from '@/systems/wfrpmagic/ui/spells/ResistTestFields';
import { RoundTestFields } from '@/systems/wfrpmagic/ui/spells/RoundTestFields';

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

    const none = te('attributeNone');

    const { resist, strength } = entry;

    return (
        <Disclosure className="col-span-2" summary={te('attributeAdvanced')}>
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
                <AttributeSelect
                    id={id('end-test')}
                    label={te('attributeEndTest')}
                    value={entry.endTest ?? ''}
                    options={tests}
                    none={none}
                    onChange={(v) => patch({ endTest: v || undefined })}
                />
                <div>
                    <Label htmlFor={id('strength')}>
                        {te('attributeStrength')}
                    </Label>
                    {typeof strength === 'object' ? (
                        <div id={id('strength')} className="text-sm">
                            {strength.formula}
                        </div>
                    ) : (
                        <BoundedNumberInput
                            id={id('strength')}
                            min={0}
                            max={100}
                            value={strength ?? 0}
                            onCommit={(v) =>
                                patch({ strength: v || undefined })
                            }
                            className="w-24"
                        />
                    )}
                </div>
                <RoundTestFields
                    id={id}
                    value={entry.roundTest}
                    onChange={(roundTest) => patch({ roundTest })}
                    options={{ tests, conditions: conditionOptions }}
                    te={te}
                />
                <AttributeSelect
                    id={id('resist')}
                    label={te('attributeResist')}
                    value={resist?.test ?? ''}
                    options={tests}
                    none={none}
                    onChange={(test) =>
                        patch({ resist: test ? { ...resist, test } : undefined })
                    }
                />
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
                <AttributeSelect
                    id={id('then')}
                    label={te('attributeThen')}
                    value={entry.then?.condition ?? ''}
                    options={conditionOptions}
                    none={none}
                    onChange={(condition) =>
                        patch({
                            then: condition
                                ? { ...entry.then, condition }
                                : undefined,
                        })
                    }
                />
                <AttributeSelect
                    id={id('swap')}
                    label={te('attributeSwap')}
                    value={entry.ifState?.swap ?? ''}
                    options={[
                        ...conditionOptions,
                        {
                            value: 'unconscious',
                            label: te('condition.unconscious'),
                        },
                    ]}
                    none={none}
                    onChange={(swap) =>
                        patch({
                            ifState: swap
                                ? { condition: entry.condition, swap }
                                : undefined,
                        })
                    }
                />
            </div>
        </Disclosure>
    );
}
