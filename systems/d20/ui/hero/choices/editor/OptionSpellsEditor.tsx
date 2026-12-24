'use client';

import { useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';

import { SpellGrantEditor } from './SpellGrantEditor';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { useSpellRefs } from '@/lib/hooks/systems-kit';
import type { ChoiceOption } from '@/types/choices';

type Spells = NonNullable<ChoiceOption['spells']>;

export function OptionSpellsEditor({
    campaignId,
    value,
    onChange,
}: {
    campaignId: string;
    value: Spells;
    onChange: (next: Spells) => void;
}) {
    const t = useTranslations('choices');

    const { data: spells = [] } = useSpellRefs(campaignId);

    const set = (i: number, patch: Partial<Spells[number]>) =>
        onChange(value.map((s, k) => (k === i ? { ...s, ...patch } : s)));

    return (
        <div className="space-y-2">
            {value.map((row, i) => (
                <div key={i} className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Input
                            type="number"
                            min={1}
                            max={MAX_CLASS_LEVEL}
                            aria-label={t('optionSpells.level')}
                            className="w-20"
                            value={row.level}
                            onChange={(e) =>
                                set(i, { level: Number(e.target.value) || 1 })
                            }
                        />
                        <SelectField
                            aria-label={t('optionSpells.spell')}
                            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                            value={row.spellId}
                            onValueChange={(spellId) => set(i, { spellId })}
                            options={[
                                ...spells.map((s) => ({
                                    value: s.id,
                                    label: `${s.name} (${s.level})`,
                                })),
                                ...(spells.some((s) => s.id === row.spellId)
                                    ? []
                                    : [
                                          {
                                              value: row.spellId,
                                              label: t('optionSpells.missing'),
                                          },
                                      ]),
                            ]}
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={t('optionSpells.remove')}
                            onClick={() =>
                                onChange(value.filter((_, k) => k !== i))
                            }
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                    <SpellGrantEditor
                        value={row.grant}
                        onChange={(grant) => set(i, { grant })}
                    />
                </div>
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={spells.length === 0}
                onClick={() =>
                    onChange([
                        ...value,
                        { level: 1, spellId: spells[0]?.id ?? '' },
                    ])
                }
            >
                <Plus className="h-4 w-4" />
                {t('optionSpells.add')}
            </Button>
        </div>
    );
}
