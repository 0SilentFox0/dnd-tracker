'use client';

import { useEffect } from 'react';

import { MagicSelects } from './MagicSelects';
import { ResistTestFields } from './ResistTestFields';

import { HudSection } from '@/components/hud/form';
import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    asMagicSpell,
    DEFAULT_SPELL_MAGIC,
    withSpellMagic,
} from '@/lib/utils/spells/model/form';

const MAX_ATTRIBUTE_LEVELS = 3;

const TARGET_TAGS = ['undead'] as const;

function useTargetTags(
    formData: SpellMagicFieldsProps['formData'],
    setFormData: SpellMagicFieldsProps['setFormData']
) {
    const targeting = formData.targeting;

    const filterable =
        targeting.kind === 'ally' ||
        targeting.kind === 'enemy' ||
        targeting.kind === 'area' ||
        targeting.kind === 'template';

    const tags = (filterable && targeting.filter?.tags) || [];

    const toggleTag = (tag: string, on: boolean) => {
        if (!filterable) return;

        const next = on ? [...tags, tag] : tags.filter((x) => x !== tag);

        const { tags: _old, ...rest } = targeting.filter ?? {};

        const filter = next.length ? { ...rest, tags: next } : rest;

        setFormData({
            ...formData,
            targeting: {
                ...targeting,
                filter: Object.keys(filter).length ? filter : undefined,
            },
        });
    };

    return { filterable, tags, toggleTag };
}

export function SpellMagicFields({
    formData,
    setFormData,
    conditions,
}: SpellMagicFieldsProps) {
    const t = useTranslator();

    const magic = formData.casting?.magic ?? DEFAULT_SPELL_MAGIC;

    const needsNormalising =
        !formData.casting?.magic ||
        !['auto', 'systemTest'].includes(formData.resolution.kind) ||
        formData.cost === 'long';

    useEffect(() => {
        if (needsNormalising) setFormData(asMagicSpell(formData));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [needsNormalising]);

    const te = (key: string) => t(`wfrpMagic.ui.editor.${key}`);

    const set = (patch: Partial<typeof magic>) =>
        setFormData(withSpellMagic(formData, { ...magic, ...patch }));

    const condition = conditions.find(
        (c) => c.key === magic.attribute?.condition
    );

    const levelCap = Math.min(condition?.maxLevel ?? 1, MAX_ATTRIBUTE_LEVELS);

    const { filterable, tags, toggleTag } = useTargetTags(
        formData,
        setFormData
    );

    return (
        <div className="col-span-2">
            <HudSection title={te('title')}>
                <div className="grid grid-cols-2 gap-4 [&>*]:min-w-0">
                    <MagicSelects
                        magic={magic}
                        set={set}
                        conditions={conditions}
                        te={te}
                    />
                    <ResistTestFields
                        formData={formData}
                        setFormData={setFormData}
                        te={te}
                    />
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                        <Checkbox
                            checked={magic.missile === true}
                            onCheckedChange={(c) =>
                                set({ missile: c === true ? true : undefined })
                            }
                        />
                        {te('missile')}
                    </label>
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                        <Checkbox
                            checked={magic.slBonus === true}
                            onCheckedChange={(c) =>
                                set({ slBonus: c === true ? true : undefined })
                            }
                        />
                        {te('slBonus')}
                    </label>
                    {filterable &&
                        TARGET_TAGS.map((tag) => (
                            <label
                                key={tag}
                                className="flex min-h-11 items-center gap-2 text-sm"
                            >
                                <Checkbox
                                    checked={tags.includes(tag)}
                                    onCheckedChange={(c) =>
                                        toggleTag(tag, c === true)
                                    }
                                />
                                {te(`targetTag_${tag}`)}
                            </label>
                        ))}
                    {magic.attribute && levelCap > 1 && (
                        <div>
                            <Label htmlFor="magic-attribute-levels">
                                {te('attributeLevels')}
                            </Label>
                            <BoundedNumberInput
                                id="magic-attribute-levels"
                                min={1}
                                max={levelCap}
                                value={magic.attribute.levels}
                                onCommit={(levels) =>
                                    set({
                                        attribute: {
                                            condition:
                                                magic.attribute?.condition ??
                                                '',
                                            levels,
                                        },
                                    })
                                }
                                className="w-24"
                            />
                        </div>
                    )}
                </div>
            </HudSection>
        </div>
    );
}
