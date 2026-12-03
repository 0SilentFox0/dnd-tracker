'use client';

import { Plus, X } from 'lucide-react';

import { TEST_OPTIONS } from './ResistTestFields';

import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { attributesOf } from '@/lib/utils/spells/model/attributes';
import type {
    AttributeEntry,
    SpellMagic,
} from '@/lib/utils/spells/model/schema';

const MAX_ENTRIES = 4;

const MAX_LEVELS = 3;

function toAttribute(list: AttributeEntry[]): SpellMagic['attribute'] {
    return list.length === 0 ? undefined : list.length === 1 ? list[0] : list;
}

export function AttributeRows({
    magic,
    set,
    conditions,
    te,
}: {
    magic: SpellMagic;
    set(patch: Partial<SpellMagic>): void;
    conditions: SpellMagicFieldsProps['conditions'];
    te(key: string): string;
}) {
    const t = useTranslator();

    const list = attributesOf(magic);

    const save = (next: AttributeEntry[]) =>
        set({ attribute: toAttribute(next) });

    const patch = (i: number, change: Partial<AttributeEntry>) =>
        save(list.map((e, j) => (j === i ? { ...e, ...change } : e)));

    const add = () => {
        const used = new Set(list.map((e) => e.condition));

        const next = conditions.find((c) => !used.has(c.key)) ?? conditions[0];

        if (next) save([...list, { condition: next.key }]);
    };

    return (
        <div className="col-span-2 space-y-3">
            {list.map((entry, i) => {
                const cap = Math.min(
                    conditions.find((c) => c.key === entry.condition)
                        ?.maxLevel ?? 1,
                    MAX_LEVELS
                );

                const formula =
                    typeof entry.rounds === 'object'
                        ? entry.rounds.formula
                        : undefined;

                return (
                    <div
                        key={i}
                        className="grid grid-cols-2 gap-3 rounded border p-2 [&>*]:min-w-0"
                    >
                        <div>
                            <Label htmlFor={`magic-attribute-${i}`}>
                                {te('attribute')}
                            </Label>
                            <SelectField
                                id={`magic-attribute-${i}`}
                                value={entry.condition}
                                onValueChange={(condition) =>
                                    patch(i, { condition })
                                }
                                placeholder={te('attribute')}
                                options={conditions.map((c) => ({
                                    value: c.key,
                                    label: te(`condition.${c.key}`),
                                }))}
                            />
                        </div>
                        {cap > 1 && (
                            <div>
                                <Label htmlFor={`magic-attribute-levels-${i}`}>
                                    {te('attributeLevels')}
                                </Label>
                                <BoundedNumberInput
                                    id={`magic-attribute-levels-${i}`}
                                    min={1}
                                    max={cap}
                                    value={entry.levels ?? 1}
                                    onCommit={(levels) => patch(i, { levels })}
                                    className="w-24"
                                />
                            </div>
                        )}
                        <div>
                            <Label htmlFor={`magic-attribute-persl-${i}`}>
                                {te('attributePerSl')}
                            </Label>
                            <BoundedNumberInput
                                id={`magic-attribute-persl-${i}`}
                                min={0}
                                max={6}
                                value={entry.perSl ?? 0}
                                onCommit={(v) =>
                                    patch(i, { perSl: v || undefined })
                                }
                                className="w-24"
                            />
                        </div>
                        <div>
                            <Label htmlFor={`magic-attribute-rounds-${i}`}>
                                {te('attributeRounds')}
                            </Label>
                            {formula !== undefined ? (
                                <div
                                    id={`magic-attribute-rounds-${i}`}
                                    className="text-sm"
                                >
                                    {formula}
                                </div>
                            ) : (
                                <BoundedNumberInput
                                    id={`magic-attribute-rounds-${i}`}
                                    min={0}
                                    max={100}
                                    value={
                                        typeof entry.rounds === 'number'
                                            ? entry.rounds
                                            : 0
                                    }
                                    onCommit={(v) =>
                                        patch(i, { rounds: v || undefined })
                                    }
                                    className="w-24"
                                />
                            )}
                        </div>
                        <div>
                            <Label htmlFor={`magic-attribute-endtest-${i}`}>
                                {te('attributeEndTest')}
                            </Label>
                            <SelectField
                                id={`magic-attribute-endtest-${i}`}
                                value={entry.endTest ?? ''}
                                onValueChange={(v) =>
                                    patch(i, { endTest: v || undefined })
                                }
                                placeholder={te('attributeEndTest')}
                                options={TEST_OPTIONS.map((o) => ({
                                    value: o.value,
                                    label: t(o.label),
                                }))}
                                allowNone
                                noneLabel={te('attributeNone')}
                            />
                        </div>
                        <div className="flex items-end">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={te('attributeRemove')}
                                onClick={() =>
                                    save(list.filter((_, j) => j !== i))
                                }
                            >
                                <X className="size-4" />
                            </Button>
                        </div>
                    </div>
                );
            })}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={list.length >= MAX_ENTRIES || conditions.length === 0}
                onClick={add}
            >
                <Plus className="size-4" />
                {te('attributeAdd')}
            </Button>
        </div>
    );
}
