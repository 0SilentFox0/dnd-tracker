'use client';

import { useTranslations } from 'next-intl';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { ForeignSaveNote } from '@/components/abilities/fields/ForeignSaveNote';
import { EffectListEditor } from '@/components/spells/form/effects/EffectListEditor';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';

type RiderProps = SpellOnlyEditorProps<'hitRider'>;

const DEFAULT_SAVE: NonNullable<RiderProps['effect']['save']> = {
    ability: 'dexterity',
    onFail: [{ kind: 'dealDamage', amount: { spellRoll: 100 } }],
};

function RiderSave({ effect, path, onChange }: RiderProps) {
    const t = useTranslator('editors');

    const tg = useTranslations('gameTerms.abilities');

    const { offers } = useAbilityComposition(useAbilityEditor().campaignId);

    const { save } = effect;

    if (!save && !offers('save')) return null;

    return (
        <>
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.save.on`}
                    checked={!!save}
                    onCheckedChange={(on) =>
                        onChange({
                            ...effect,
                            save: on ? DEFAULT_SAVE : undefined,
                        })
                    }
                />
                <Label htmlFor={`${path}.save.on`}>
                    {t('spellEffects.fields.hitRider.save')}
                </Label>
            </div>
            <ForeignSaveNote value={{ save }} />
            {save && (
                <>
                    <div className="col-span-3">
                        <Label
                            htmlFor={`${path}.save.ability`}
                            className="text-xs text-muted-foreground"
                        >
                            {t('spellEffects.zone.ability')}
                        </Label>
                        <SelectField
                            id={`${path}.save.ability`}
                            value={save.ability}
                            options={ABILITY_KEYS.map((k) => ({
                                value: k,
                                label: tg(`${k}.label`),
                            }))}
                            onValueChange={(a) =>
                                onChange({
                                    ...effect,
                                    save: { ...save, ability: a as AbilityKey },
                                })
                            }
                        />
                    </div>
                    <div className="col-span-6">
                        <EffectListEditor
                            effects={save.onFail}
                            path={`${path}.save.onFail`}
                            limits={{ min: 1, max: 3 }}
                            labels={{
                                heading: t(
                                    'spellEffects.fields.hitRider.onFail'
                                ),
                                add: t('spellEffects.zone.addEffect'),
                            }}
                            onChange={(onFail) =>
                                onChange({
                                    ...effect,
                                    save: { ...save, onFail },
                                })
                            }
                        />
                    </div>
                </>
            )}
        </>
    );
}

export function HitRiderEditor({ effect, path, onChange }: RiderProps) {
    const owner = { kind: 'hitRider', effect, path } as const;

    const field = (
        name: string,
        input: 'number' | 'text' | 'toggle' | 'duration' | 'select',
        options?: readonly string[],
        optional?: boolean
    ) => (
        <SpellOnlyField
            owner={owner}
            field={{ name, input, options, optional }}
            onChange={onChange}
        />
    );

    return (
        <>
            {field('attackKind', 'select', ['melee', 'ranged', 'any'])}
            {field('extraDice', 'text')}
            {field('damageType', 'text')}
            {field('charges', 'number')}
            {field('duration', 'duration')}
            {field('target', 'select', ['self', 'eventTarget'], true)}
            {field('consumeOnMiss', 'toggle')}
            {field('expireAtTurnEnd', 'toggle')}
            <RiderSave effect={effect} path={path} onChange={onChange} />
        </>
    );
}
