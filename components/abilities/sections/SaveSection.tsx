'use client';

import { useTranslations } from 'next-intl';

import type { AbilitySectionProps } from '../editor/AbilityPanel';
import { useAbilityEditor, useErrorsUnder } from '../editor/editor-context';
import { FieldErrors } from '../editor/FieldErrors';
import { ForeignSaveNote } from '../fields/ForeignSaveNote';
import { SectionTitle } from './SectionTitle';

import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';

const DEFAULT_DC = 13;

export function SaveSection({
    ability,
    path,
    onChange,
}: Omit<AbilitySectionProps, 'state'>) {
    const t = useTranslations('abilities.save');

    const tg = useTranslations('gameTerms.abilities');

    const errors = useErrorsUnder(`${path}.save`);

    const { offers, saveDc = { min: 1, max: 30 } } = useAbilityComposition(
        useAbilityEditor().campaignId
    );

    const current = ability.save;

    if (ability.trigger.event === 'passive' || !(current || offers('save')))
        return null;

    const setSave = (save: { ability: AbilityKey; dc: number } | undefined) => {
        const { save: _s, ...rest } = ability;

        onChange(save ? { ...rest, save } : rest);
    };

    return (
        <div className="space-y-2">
            <SectionTitle>{t('title')}</SectionTitle>
            <div className="flex items-center gap-2">
                <SelectField
                    aria-label={t('abilityAria')}
                    triggerClassName="h-9 w-auto rounded-lg border border-hud-line bg-hud-field px-2 text-sm"
                    value={ability.save?.ability ?? ''}
                    onValueChange={(key) =>
                        setSave(
                            key
                                ? {
                                      ability: key as AbilityKey,
                                      dc: ability.save?.dc ?? DEFAULT_DC,
                                  }
                                : undefined
                        )
                    }
                    allowNone
                    noneLabel={t('none')}
                    options={ABILITY_KEYS.map((key) => ({
                        value: key,
                        label: tg(`${key}.label`),
                    }))}
                />
                {current && (
                    <NumberInput
                        min={saveDc.min}
                        max={saveDc.max}
                        emptyValue={DEFAULT_DC}
                        className="w-20"
                        aria-label={t('dcAria')}
                        value={current.dc}
                        onChange={(dc) =>
                            setSave({ ability: current.ability, dc })
                        }
                    />
                )}
            </div>
            {offers('save') ? (
                <p className="text-xs text-muted-foreground">{t('hint')}</p>
            ) : (
                <ForeignSaveNote value={{ save: current }} />
            )}
            <FieldErrors errors={errors} />
        </div>
    );
}
