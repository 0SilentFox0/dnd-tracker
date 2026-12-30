'use client';

import { useTranslations } from 'next-intl';

import { BoundedField } from './BoundedField';
import { type SpellGrant, SpellGrantLimits } from './SpellGrantLimits';
import { UnitKnownSpells } from './UnitKnownSpells';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { DEFAULT_LIMITS } from '@/lib/utils/rules/systems/limits';
import type { Spell } from '@/types/content/spells';
import type { Unit, UnitSpellcasting } from '@/types/content/units';

interface SpellcastingLimits {
    spellRank: { min: number; max: number };
    dc: { min: number; max: number };
}

const DEFAULT_SPELLCASTING_LIMITS: SpellcastingLimits = {
    spellRank: DEFAULT_LIMITS.spellRank,
    dc: DEFAULT_LIMITS.dc,
};

const ATTACK_BOUNDS = [-5, 20] as const;

function SpellGrantCard({
    grant,
    index,
    name,
    onPatch,
    onRemove,
    limits,
}: {
    limits: SpellcastingLimits;
    grant: SpellGrant;
    index: number;
    name: string;
    onPatch: (patch: Partial<SpellGrant>) => void;
    onRemove: () => void;
}) {
    const t = useTranslations('units.spellcasting');

    const tCommon = useTranslations('common.actions');

    return (
        <section className="space-y-3 rounded-sm border p-3">
            <div className="flex items-center justify-between gap-2">
                <h4 className="font-medium">{name}</h4>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t('removeLabel', { name })}
                    onClick={onRemove}
                >
                    {tCommon('delete')}
                </Button>
            </div>
            <div className="ds-fields ds-fields--num">
                <SpellGrantLimits
                    grant={grant}
                    index={index}
                    name={name}
                    onPatch={onPatch}
                />
                <BoundedField
                    id={`grant-level-${index}`}
                    label={t('castLevel', { name })}
                    value={grant.castLevel}
                    bounds={[1, limits.spellRank.max]}
                    onChange={(castLevel) => onPatch({ castLevel })}
                />
                <BoundedField
                    id={`grant-dc-${index}`}
                    label={t('grantDc', { name })}
                    value={grant.dc}
                    bounds={[limits.dc.min, limits.dc.max]}
                    onChange={(dc) => onPatch({ dc })}
                />
                <BoundedField
                    id={`grant-attack-${index}`}
                    label={t('grantAttack', { name })}
                    value={grant.attackBonus}
                    bounds={ATTACK_BOUNDS}
                    onChange={(attackBonus) => onPatch({ attackBonus })}
                />
            </div>
            <Label variant="plain" className="flex items-center gap-2">
                <Checkbox
                    checked={!!grant.legendaryOnly}
                    onCheckedChange={(v) =>
                        onPatch({ legendaryOnly: v === true || undefined })
                    }
                />
                {t('legendaryOnly')}
            </Label>
        </section>
    );
}

export function UnitSpellcastingFields({
    formData,
    spells,
    onChange,
    limits = DEFAULT_SPELLCASTING_LIMITS,
}: {
    limits?: SpellcastingLimits;
    formData: Partial<Unit>;
    spells: Pick<Spell, 'id' | 'name' | 'level'>[];
    onChange: (data: Partial<Unit>) => void;
}) {
    const t = useTranslations('units.spellcasting');

    const tAbilities = useTranslations('gameTerms.abilities');

    const block = {
        ...formData.spellcasting,
        spells: formData.spellcasting?.spells ?? [],
    };

    const set = (patch: Partial<UnitSpellcasting>) =>
        onChange({ spellcasting: { ...block, ...patch } });

    const patchGrant = (i: number, patch: Partial<SpellGrant>) =>
        set({
            spells: block.spells.map((g, index) =>
                index === i ? { ...g, ...patch } : g
            ),
        });

    return (
        <div className="space-y-4">
            <div className="ds-fields">
                <div>
                    <Label htmlFor="spellcasting-ability">{t('ability')}</Label>
                    <SelectField
                        id="spellcasting-ability"
                        value={block.ability ?? ''}
                        allowNone
                        noneLabel={t('bestMental')}
                        options={ABILITY_KEYS.map((value) => ({
                            value,
                            label: tAbilities(`${value}.label`),
                        }))}
                        onValueChange={(v) =>
                            set({
                                ability: (v ||
                                    undefined) as UnitSpellcasting['ability'],
                            })
                        }
                    />
                </div>
                <BoundedField
                    id="spellcasting-dc"
                    label={t('dc')}
                    value={block.dc}
                    bounds={[limits.dc.min, limits.dc.max]}
                    onChange={(dc) => set({ dc })}
                />
                <BoundedField
                    id="spellcasting-attack"
                    label={t('attackBonus')}
                    value={block.attackBonus}
                    bounds={ATTACK_BOUNDS}
                    onChange={(attackBonus) => set({ attackBonus })}
                />
            </div>
            <SelectField
                value=""
                placeholder={t('addSpell')}
                options={spells
                    .filter(
                        (s) => !block.spells.some((g) => g.spellId === s.id)
                    )
                    .map((s) => ({ value: s.id, label: s.name }))}
                onValueChange={(spellId) =>
                    set({ spells: [...block.spells, { spellId }] })
                }
            />
            {block.spells.map((grant, i) => (
                <SpellGrantCard
                    limits={limits}
                    key={grant.spellId}
                    grant={grant}
                    index={i}
                    name={
                        spells.find((s) => s.id === grant.spellId)?.name ??
                        t('unknownSpell', { id: grant.spellId })
                    }
                    onPatch={(patch) => patchGrant(i, patch)}
                    onRemove={() =>
                        set({ spells: block.spells.filter((_, n) => n !== i) })
                    }
                />
            ))}
            <p className="text-sm text-muted-foreground">{t('hint')}</p>
            <UnitKnownSpells
                formData={formData}
                spells={spells}
                onChange={onChange}
            />
        </div>
    );
}
