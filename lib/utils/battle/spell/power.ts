import type { AbilityKey } from '@/lib/constants/abilities';
import { textRef } from '@/lib/i18n/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import {
    type Suppression,
    suppressionOf,
} from '@/lib/utils/abilities/engine/effects/suppression';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    archetypeRef,
    heroMagicMultiplier,
} from '@/lib/utils/battle/damage/hero-dm-multiplier';
import { multiplierRow, stepRow } from '@/lib/utils/battle/damage/rows';
import { weakenedDamageCut } from '@/lib/utils/battle/spell/weaken';
import { signed } from '@/lib/utils/common/format';
import type { Rng } from '@/lib/utils/common/rng';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SpellPowerSource } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { DamageRow } from '@/types/battle-actions';

export function spellAttackBonus(
    caster: BattleParticipant,
    rules: Ruleset,
    weapon = false,
    ability?: AbilityKey
): number {
    const { magic } = ruleSystemOf(rules);

    return (
        magic.spellAttackBonus?.(caster, weapon, ability) ??
        caster.spellcasting.spellAttackBonus ??
        0
    );
}

export interface SpellPower {
    heal: number;
    damage: number;
    /** Damage before a suppression cut: damage over time ignores the cut */
    uncutDamage?: number;
    breakdown: DamageRow[];
}

export function computeSpellPower(input: {
    caster: BattleParticipant;
    rules: Ruleset;
    groupId: string | null;
    rolls: number[];
    participants: BattleParticipant[];
    extra?: StaticEffect[];
    addAbilityMod?: boolean;
    damageBonus?: number;
    spell?: SpellPowerSource;
    overcastDamage?: number;
    rng?: Rng;
    /** `undefined` reads the caster's marks, `null` means a cast that already decided not to weaken */
    suppression?: Suppression | null;
}): SpellPower {
    const { caster, rolls } = input;

    const flat =
        input.spell &&
        ruleSystemOf(input.rules).magic.spellPower?.({
            caster,
            spell: input.spell,
            overcastDamage: input.overcastDamage ?? 0,
            rules: input.rules,
        });

    if (flat) return flat;

    if (rolls.length === 0) return { heal: 0, damage: 0, breakdown: [] };

    const sum = rolls.reduce((a, b) => a + b, 0);

    const breakdown: DamageRow[] = [
        stepRow(textRef('battleLog.damage.rows.dice'), sum),
    ];

    const heal = sum + (input.damageBonus ?? 0);

    const mods = collectModifiers(
        withSelf(input.participants, caster),
        caster.basicInfo.id,
        { damage: { kind: 'magic', school: input.groupId } },
        input.extra
    );

    const percentBonus = Math.trunc((sum * mods.percent) / 100);

    for (const e of mods.entries) {
        if (e.flat) breakdown.push(stepRow(e.label, signed(e.flat)));

        if (e.percent)
            breakdown.push(
                stepRow(
                    e.label,
                    `${signed(e.percent)}% (${signed(Math.trunc((sum * e.percent) / 100))})`
                )
            );
    }

    const suppression =
        input.suppression === undefined
            ? suppressionOf(caster, input.participants, input.groupId)
            : input.suppression;

    const cut = suppression ? weakenedDamageCut(sum, suppression.percent) : 0;

    if (suppression && cut)
        breakdown.push(
            stepRow(
                suppression.label,
                `${signed(-suppression.percent)}% (${signed(-cut)})`
            )
        );

    const diceFlat = mods.rolls.reduce((acc, b) => {
        const value = rollDiceBonuses([b], input.rng).total;

        breakdown.push(stepRow(b.label, `${signed(value)} (${b.dice})`));

        return acc + value;
    }, 0);

    const abilityMod = input.addAbilityMod
        ? (ruleSystemOf(input.rules).magic.spellAbilityMod?.(caster) ?? null)
        : null;

    if (abilityMod)
        breakdown.push(
            stepRow(
                textRef('battleLog.damage.rows.spellMod', {
                    label: abilityMod.label,
                }),
                signed(abilityMod.mod)
            )
        );

    if (input.damageBonus)
        breakdown.push(
            stepRow(
                textRef('battleLog.damage.rows.spellBonus'),
                signed(input.damageBonus)
            )
        );

    const raw =
        heal + mods.flat + diceFlat + percentBonus + (abilityMod?.mod ?? 0) - cut;

    const mult = heroMagicMultiplier(caster);

    const scaled = (n: number) => (mult === 1 ? n : Math.floor(n * mult));

    const damage = scaled(raw);

    if (mult !== 1)
        breakdown.push(multiplierRow(archetypeRef(caster), mult, damage));

    return {
        heal: heal + (abilityMod?.mod ?? 0),
        damage,
        ...(cut > 0 && { uncutDamage: scaled(raw + cut) }),
        breakdown,
    };
}
