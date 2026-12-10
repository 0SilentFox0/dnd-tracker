'use client';

import { InlineAttackFields } from '../InlineAttackFields';
import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';
import { ZoneTriggerEditor } from '../ZoneTriggerEditor';

import { AbilityListEditor } from '@/components/abilities/editor/AbilityListEditor';
import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';
import { SUMMON_INLINE_SIZES } from '@/lib/utils/spells/model/schema';

type SummonInline = SpellOnlyEditorProps<'summonInline'>['effect'];

type InlineAttack = NonNullable<SummonInline['attacks']>[number];

const NEW_ATTACK: InlineAttack = {
    name: 'N',
    attackBonus: 4,
    damageDice: '1d6',
    damageType: 'bludgeoning',
};

const MAX_ATTACKS = 6;

const SCALING_FIELDS = [
    'hp',
    'ac',
    'attackBonus',
    'damage',
    'attacks',
] as const;

const toNumber = (v: string, fallback: number) =>
    v === '' ? fallback : Number(v);

export function SummonInlineEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'summonInline'>) {
    const t = useTranslator('editors');

    const { campaignId } = useAbilityEditor();

    const { attacks = [], aura } = effect;

    const owner = { kind: 'summonInline', effect, path } as const;

    const setAttack = (i: number, patch: Partial<InlineAttack>) => {
        const next = attacks.map((a, idx) =>
            idx === i ? { ...a, ...patch } : a
        );

        onChange({ ...effect, attacks: next });
    };

    const removeAttack = (i: number) => {
        const next = attacks.filter((_, idx) => idx !== i);

        onChange({ ...effect, attacks: next.length ? next : undefined });
    };

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{ name: 'name', input: 'text' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'size',
                    input: 'select',
                    options: SUMMON_INLINE_SIZES,
                }}
                onChange={onChange}
            />
            {typeof effect.count === 'number' && (
                <SpellOnlyField
                    owner={owner}
                    field={{ name: 'count', input: 'number' }}
                    onChange={onChange}
                />
            )}
            <SpellOnlyField
                owner={owner}
                field={{ name: 'upcastEvery', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'upcastCount', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'speed', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'duration', input: 'duration' }}
                onChange={onChange}
            />
            <div className="col-span-3 space-y-1">
                <Label
                    htmlFor={`${path}.ac`}
                    className="text-xs text-muted-foreground"
                >
                    {t('spellEffects.fields.summonInline.ac')}
                </Label>
                <div className="flex items-center gap-2">
                    <Switch
                        id={`${path}.ac.spellDc`}
                        aria-label={t(
                            'spellEffects.fields.summonInline.acSpellDc'
                        )}
                        checked={effect.ac === 'spellDc'}
                        onCheckedChange={(on) =>
                            onChange({ ...effect, ac: on ? 'spellDc' : 10 })
                        }
                    />
                    <span className="text-xs">
                        {t('spellEffects.fields.summonInline.acSpellDc')}
                    </span>
                    {effect.ac !== 'spellDc' && (
                        <Input
                            id={`${path}.ac`}
                            type="number"
                            value={effect.ac}
                            onChange={(e) =>
                                onChange({
                                    ...effect,
                                    ac: toNumber(e.target.value, 10),
                                })
                            }
                        />
                    )}
                </div>
            </div>
            <div className="col-span-3 space-y-1">
                <Label
                    htmlFor={`${path}.hp`}
                    className="text-xs text-muted-foreground"
                >
                    {t('spellEffects.fields.summonInline.hp')}
                </Label>
                <div className="flex items-center gap-2">
                    <Switch
                        id={`${path}.hp.item`}
                        aria-label={t(
                            'spellEffects.fields.summonInline.hpItem'
                        )}
                        checked={effect.hp === null}
                        onCheckedChange={(on) =>
                            onChange({ ...effect, hp: on ? null : 10 })
                        }
                    />
                    <span className="text-xs">
                        {t('spellEffects.fields.summonInline.hpItem')}
                    </span>
                    {effect.hp !== null && (
                        <Input
                            id={`${path}.hp`}
                            type="number"
                            value={effect.hp}
                            onChange={(e) =>
                                onChange({
                                    ...effect,
                                    hp: toNumber(e.target.value, 10),
                                })
                            }
                        />
                    )}
                </div>
            </div>
            <div className="col-span-6 space-y-2">
                <p className="text-xs font-medium">
                    {t('spellEffects.fields.summonInline.attacks')}
                </p>
                {attacks.map((a, i) => (
                    <InlineAttackFields
                        key={i}
                        attack={a}
                        path={`${path}.attacks.${i}`}
                        onPatch={(patch) => setAttack(i, patch)}
                        onRemove={() => removeAttack(i)}
                    />
                ))}
                {attacks.length < MAX_ATTACKS && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                            onChange({
                                ...effect,
                                attacks: [...attacks, { ...NEW_ATTACK }],
                            })
                        }
                    >
                        {t('spellEffects.fields.summonInline.addAttack')}
                    </Button>
                )}
            </div>
            <SpellOnlyField
                owner={owner}
                field={{ name: 'multiattack', input: 'number', optional: true }}
                onChange={onChange}
            />
            <div className="col-span-6">
                <AbilityListEditor
                    campaignId={campaignId}
                    value={effect.abilities ?? []}
                    onChange={(list) =>
                        onChange(
                            pruneEmpty({
                                ...effect,
                                abilities: list.length ? list : undefined,
                            })
                        )
                    }
                />
            </div>
            <div className="col-span-6 space-y-1">
                <p className="text-xs font-medium">
                    {t('spellEffects.fields.summonInline.scalingHeading')}
                </p>
                <p className="text-xs text-muted-foreground">
                    {t('spellEffects.hints.summonScaling')}
                </p>
            </div>
            {SCALING_FIELDS.map((name) => (
                <SpellOnlyField
                    key={name}
                    owner={owner}
                    field={{
                        name: `scaling.${name}`,
                        input: 'text',
                        optional: true,
                    }}
                    onChange={onChange}
                />
            ))}
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.aura.on`}
                    checked={!!aura}
                    onCheckedChange={(on) =>
                        onChange({
                            ...effect,
                            aura: on
                                ? { radiusFeet: 10, side: 'enemies' }
                                : undefined,
                        })
                    }
                />
                <Label htmlFor={`${path}.aura.on`}>
                    {t('spellEffects.fields.summonInline.auraToggle')}
                </Label>
            </div>
            {aura && (
                <>
                    <SpellOnlyField
                        owner={owner}
                        field={{ name: 'aura.radiusFeet', input: 'number' }}
                        onChange={onChange}
                    />
                    <SpellOnlyField
                        owner={owner}
                        field={{
                            name: 'aura.side',
                            input: 'select',
                            options: ['enemies', 'allies', 'all'],
                        }}
                        onChange={onChange}
                    />
                    <ZoneTriggerEditor
                        value={aura.onEnter}
                        path={`${path}.aura.onEnter`}
                        label={t(
                            'spellEffects.fields.summonInline.aura.onEnter'
                        )}
                        onChange={(onEnter) =>
                            onChange({ ...effect, aura: { ...aura, onEnter } })
                        }
                    />
                    <ZoneTriggerEditor
                        value={aura.onTurnStart}
                        path={`${path}.aura.onTurnStart`}
                        label={t(
                            'spellEffects.fields.summonInline.aura.onTurnStart'
                        )}
                        onChange={(onTurnStart) =>
                            onChange({
                                ...effect,
                                aura: { ...aura, onTurnStart },
                            })
                        }
                    />
                </>
            )}
        </>
    );
}
