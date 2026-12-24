'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { DraftInput } from '@/components/ui/draft-input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/i18n/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';
import type { TierDice } from '@/lib/utils/spells/model/schema';

const NONE = 'none';

const ABILITY_OPTIONS = [NONE, 'spellcasting', ...ABILITY_KEYS] as const;

const showTier = (v: TierDice | undefined) =>
    Array.isArray(v) ? v.join(', ') : (v ?? '');

const parseTier = (text: string): TierDice | undefined => {
    const parts = text.split(',').map((x) => x.trim());

    if (parts.length === 4) return parts as TierDice;

    return text.trim() || undefined;
};

export function WeaponOverrideEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'weaponOverride'>) {
    const t = useTranslator('editors');

    const label = (name: string) =>
        t(`spellEffects.fields.weaponOverride.${name}`);

    const patch = (p: Partial<typeof effect>) =>
        onChange(pruneEmpty({ ...effect, ...p }));

    const owner = { kind: 'weaponOverride', effect, path } as const;

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'appliesTo',
                    input: 'select',
                    options: ['melee', 'ranged', 'all'],
                }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'target',
                    input: 'select',
                    options: ['self', 'targets'],
                }}
                onChange={onChange}
            />
            <div className="col-span-3 space-y-1">
                <Label className="text-xs text-muted-foreground">
                    {label('ability')}
                </Label>
                <SelectField
                    aria-label={label('ability')}
                    value={effect.ability ?? NONE}
                    options={ABILITY_OPTIONS.map((value) => ({
                        value,
                        label: t(`spellEffects.options.ability.${value}`),
                    }))}
                    onValueChange={(v) =>
                        patch({
                            ability:
                                v === NONE
                                    ? undefined
                                    : (v as typeof effect.ability),
                        })
                    }
                />
            </div>
            <div className="col-span-3 space-y-1">
                <Label className="text-xs text-muted-foreground">
                    {label('die')}
                </Label>
                <DraftInput
                    aria-label={label('die')}
                    value={showTier(effect.die)}
                    onChange={(text) => patch({ die: parseTier(text) })}
                />
            </div>
            <div className="col-span-3 space-y-1">
                <Label className="text-xs text-muted-foreground">
                    {label('damageType')}
                </Label>
                <DraftInput
                    aria-label={label('damageType')}
                    value={effect.damageType ?? ''}
                    onChange={(text) =>
                        patch({ damageType: text.trim() || undefined })
                    }
                />
            </div>
            <div className="col-span-3 space-y-1">
                <Label className="text-xs text-muted-foreground">
                    {label('extraDice')}
                </Label>
                <DraftInput
                    aria-label={label('extraDice')}
                    value={showTier(effect.extraDice)}
                    onChange={(text) => patch({ extraDice: parseTier(text) })}
                />
            </div>
            {(['attackBonus', 'damageBonus', 'upcastEvery'] as const).map(
                (name) => (
                    <div key={name} className="col-span-2 space-y-1">
                        <Label className="text-xs text-muted-foreground">
                            {label(name)}
                        </Label>
                        <NumberInput
                            aria-label={label(name)}
                            inputMode="text"
                            value={effect[name]}
                            onChange={(v) => patch({ [name]: v })}
                        />
                    </div>
                )
            )}
            {(['magical', 'consumeOnUse'] as const).map((name) => (
                <div key={name} className="col-span-3 flex items-center gap-2">
                    <Switch
                        id={`${path}.${name}`}
                        checked={effect[name] === true}
                        onCheckedChange={(on) =>
                            patch({ [name]: on ? true : undefined })
                        }
                    />
                    <Label htmlFor={`${path}.${name}`}>{label(name)}</Label>
                </div>
            ))}
            <SpellOnlyField
                owner={owner}
                field={{ name: 'duration', input: 'duration' }}
                onChange={onChange}
            />
        </>
    );
}
