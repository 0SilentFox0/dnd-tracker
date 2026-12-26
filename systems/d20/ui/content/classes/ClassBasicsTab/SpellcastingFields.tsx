'use client';

import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { CLASS_CASTERS } from '@/systems/d20/constants/classes';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import type { ClassCaster } from '@/systems/d20/types/classes';
import { SpellListHint } from '@/systems/d20/ui/content/classes/SpellListHint';

interface Props {
    data: ClassFormData;
    patch: (next: Partial<ClassFormData>) => void;
    campaignId?: string;
}

export function SpellcastingFields({ data, patch, campaignId }: Props) {
    const t = useTranslations();

    const tg = useTranslator('gameTerms');

    const isCaster = data.caster !== 'none';

    return (
        <>
            <div className="space-y-2">
                <Label htmlFor="class-caster">
                    {t('classes.basics.caster')}
                </Label>
                <SelectField
                    id="class-caster"
                    value={data.caster}
                    onValueChange={(v) => patch({ caster: v as ClassCaster })}
                    options={CLASS_CASTERS.map((c) => ({
                        value: c,
                        label: t(`classes.casters.${c}`),
                    }))}
                />
            </div>

            {isCaster && (
                <div className="space-y-2">
                    <Label htmlFor="class-spell-ability">
                        {t('classes.basics.spellAbility')}
                    </Label>
                    <SelectField
                        id="class-spell-ability"
                        value={data.spellcastingAbility ?? ''}
                        onValueChange={(v) =>
                            patch({
                                spellcastingAbility: (v ||
                                    null) as AbilityKey | null,
                            })
                        }
                        options={ABILITY_KEYS.map((k) => ({
                            value: k,
                            label: tg(`abilities.${k}.label`),
                        }))}
                        allowNone
                    />
                </div>
            )}

            {isCaster && (
                <div className="space-y-2">
                    <Label htmlFor="class-spell-list">
                        {t('classes.basics.spellList')}
                    </Label>
                    <Input
                        id="class-spell-list"
                        value={data.spellList ?? ''}
                        placeholder={data.name}
                        onChange={(e) =>
                            patch({
                                spellList: e.target.value.trim()
                                    ? e.target.value
                                    : null,
                            })
                        }
                    />
                    {campaignId && data.spellList && (
                        <SpellListHint
                            campaignId={campaignId}
                            tag={data.spellList}
                        />
                    )}
                </div>
            )}
        </>
    );
}
