'use client';

import { InlineAttackFields } from '../InlineAttackFields';
import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const NONE = 'none';

const ABILITY_OPTIONS = [NONE, 'spellcasting', ...ABILITY_KEYS] as const;

export function NaturalWeaponEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'naturalWeapon'>) {
    const t = useTranslator('editors');

    const owner = { kind: 'naturalWeapon', effect, path } as const;

    const { attack } = effect;

    return (
        <>
            <div className="col-span-6">
                <InlineAttackFields
                    attack={attack}
                    path={`${path}.attack`}
                    onPatch={(patch) =>
                        onChange({ ...effect, attack: { ...attack, ...patch } })
                    }
                />
            </div>
            <div className="col-span-3 space-y-1">
                <Label className="text-xs text-muted-foreground">
                    {t('spellEffects.fields.naturalWeapon.ability')}
                </Label>
                <SelectField
                    aria-label={t('spellEffects.fields.naturalWeapon.ability')}
                    value={attack.ability ?? NONE}
                    options={ABILITY_OPTIONS.map((value) => ({
                        value,
                        label: t(`spellEffects.options.ability.${value}`),
                    }))}
                    onValueChange={(v) =>
                        onChange({
                            ...effect,
                            attack: {
                                ...attack,
                                ability:
                                    v === NONE
                                        ? undefined
                                        : (v as typeof attack.ability),
                            },
                        })
                    }
                />
            </div>
            <div className="col-span-3 flex items-center gap-2">
                <Switch
                    id={`${path}.attack.magical`}
                    checked={attack.magical === true}
                    onCheckedChange={(on) =>
                        onChange({
                            ...effect,
                            attack: { ...attack, magical: on || undefined },
                        })
                    }
                />
                <Label htmlFor={`${path}.attack.magical`}>
                    {t('spellEffects.fields.naturalWeapon.magical')}
                </Label>
            </div>
            <div className="col-span-3 flex items-center gap-2">
                <Switch
                    id={`${path}.attack.ranged`}
                    checked={attack.type === 'ranged'}
                    onCheckedChange={(on) =>
                        onChange({
                            ...effect,
                            attack: {
                                ...attack,
                                type: on ? 'ranged' : undefined,
                            },
                        })
                    }
                />
                <Label htmlFor={`${path}.attack.ranged`}>
                    {t('spellEffects.fields.naturalWeapon.ranged')}
                </Label>
            </div>
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'target',
                    input: 'select',
                    options: ['self', 'targets'],
                }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'duration', input: 'duration' }}
                onChange={onChange}
            />
        </>
    );
}
