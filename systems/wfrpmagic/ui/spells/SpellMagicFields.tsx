'use client';

import { useEffect, useEffectEvent } from 'react';

import { AttributeRows } from '@/systems/wfrpmagic/ui/spells/AttributeRows';
import { MagicSelects } from '@/systems/wfrpmagic/ui/spells/MagicSelects';
import { ResistTestFields } from '@/systems/wfrpmagic/ui/spells/ResistTestFields';

import { HudSection } from '@/components/hud/form';
import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    asMagicSpell,
    DEFAULT_SPELL_MAGIC,
    withSpellMagic,
} from '@/lib/utils/spells/model/form';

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

    const normalise = useEffectEvent(() => setFormData(asMagicSpell(formData)));

    useEffect(() => {
        if (needsNormalising) normalise();
    }, [needsNormalising]);

    const te = (key: string) => t(`wfrpMagicEditor.${key}`);

    const set = (patch: Partial<typeof magic>) =>
        setFormData(withSpellMagic(formData, { ...magic, ...patch }));

    const { filterable, tags, toggleTag } = useTargetTags(
        formData,
        setFormData
    );

    return (
        <div className="col-span-2">
            <HudSection title={te('title')}>
                <div className="grid grid-cols-2 gap-4 [&>*]:min-w-0">
                    <MagicSelects magic={magic} set={set} te={te} />
                    <ResistTestFields
                        formData={formData}
                        setFormData={setFormData}
                        te={te}
                    />
                    <Label
                        variant="plain"
                        className="flex min-h-11 items-center gap-2 text-sm"
                    >
                        <Checkbox
                            checked={magic.missile === true}
                            onCheckedChange={(c) =>
                                set({ missile: c === true ? true : undefined })
                            }
                        />
                        {te('missile')}
                    </Label>
                    <Label
                        variant="plain"
                        className="flex min-h-11 items-center gap-2 text-sm"
                    >
                        <Checkbox
                            checked={magic.slBonus === true}
                            onCheckedChange={(c) =>
                                set({ slBonus: c === true ? true : undefined })
                            }
                        />
                        {te('slBonus')}
                    </Label>
                    {filterable &&
                        TARGET_TAGS.map((tag) => (
                            <Label
                                variant="plain"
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
                            </Label>
                        ))}
                    <AttributeRows
                        magic={magic}
                        set={set}
                        conditions={conditions}
                        te={te}
                    />
                </div>
            </HudSection>
        </div>
    );
}
