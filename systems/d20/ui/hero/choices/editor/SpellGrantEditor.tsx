'use client';

import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells/spells';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { CHOICE_LIMITS } from '@/systems/d20/constants/choices';
import type { SpellGrantPolicy } from '@/systems/d20/types/selections';

export function SpellGrantEditor({
    value,
    onChange,
}: {
    value?: SpellGrantPolicy;
    onChange: (next: SpellGrantPolicy | undefined) => void;
}) {
    const t = useTranslations('choices');

    const tg = useTranslator('gameTerms');

    const set = (patch: Partial<SpellGrantPolicy>) =>
        value && onChange({ ...value, ...patch });

    return (
        <fieldset className="space-y-2 rounded-sm border border-hud-line p-2">
            <Label variant="plain" className="flex items-center gap-2 text-sm">
                <Checkbox
                    checked={!!value}
                    onCheckedChange={(v) =>
                        onChange(
                            v === true
                                ? { uses: 1, rest: 'long', via: 'grant' }
                                : undefined
                        )
                    }
                />
                {t('grant.freeCast')}
            </Label>
            {value && (
                <div className="ds-fields">
                    <Label variant="plain" className="text-xs">
                        {t('grant.uses')}
                        <NumberInput
                            aria-label={t('grant.usesAria')}
                            min={1}
                            max={CHOICE_LIMITS.grantUses}
                            emptyValue={1}
                            disabled={value.uses === 'proficiency'}
                            value={
                                value.uses === 'proficiency' ? undefined : value.uses
                            }
                            onChange={(uses) => set({ uses })}
                        />
                    </Label>
                    <Label
                        variant="plain"
                        className="flex items-center gap-2 text-xs"
                    >
                        <Checkbox
                            checked={value.uses === 'proficiency'}
                            onCheckedChange={(v) =>
                                set({
                                    uses: v === true ? 'proficiency' : 1,
                                })
                            }
                        />
                        {t('grant.proficiency')}
                    </Label>
                    <Label variant="plain" className="text-xs">
                        {t('grant.rest')}
                        <SelectField
                            aria-label={t('grant.restAria')}
                            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                            value={value.rest}
                            onValueChange={(rest) =>
                                set({ rest: rest as 'short' | 'long' })
                            }
                            options={[
                                { value: 'long', label: t('grant.restLong') },
                                { value: 'short', label: t('grant.restShort') },
                            ]}
                        />
                    </Label>
                    <Label variant="plain" className="text-xs">
                        {t('grant.circle')}
                        <Input
                            aria-label={t('grant.circleAria')}
                            type="number"
                            min={0}
                            max={MAX_SPELL_LEVEL}
                            value={value.castLevel ?? ''}
                            onChange={(e) =>
                                set({
                                    castLevel:
                                        e.target.value === ''
                                            ? undefined
                                            : Number(e.target.value),
                                })
                            }
                        />
                    </Label>
                    <Label variant="plain" className="text-xs">
                        {t('grant.ability')}
                        <SelectField
                            aria-label={t('grant.abilityAria')}
                            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                            value={value.dcAbility ?? ''}
                            onValueChange={(ability) =>
                                set({
                                    dcAbility: (ability || undefined) as
                                        | AbilityKey
                                        | undefined,
                                })
                            }
                            allowNone
                            noneLabel={t('grant.abilityDefault')}
                            options={ABILITY_KEYS.map((key) => ({
                                value: key,
                                label: tg(`abilities.${key}.label`),
                            }))}
                        />
                    </Label>
                    <Label
                        variant="plain"
                        className="flex items-center gap-2 text-xs"
                    >
                        <Checkbox
                            checked={value.via === 'slotOrGrant'}
                            onCheckedChange={(v) =>
                                set({
                                    via: v === true ? 'slotOrGrant' : 'grant',
                                })
                            }
                        />
                        {t('grant.viaSlots')}
                    </Label>
                    <Label variant="plain" className="text-xs sm:col-span-2">
                        {t('grant.sharedPool')}
                        <Input
                            aria-label={t('grant.sharedPoolAria')}
                            value={value.sharedPool ?? ''}
                            onChange={(e) =>
                                set({ sharedPool: e.target.value || undefined })
                            }
                        />
                    </Label>
                </div>
            )}
        </fieldset>
    );
}
