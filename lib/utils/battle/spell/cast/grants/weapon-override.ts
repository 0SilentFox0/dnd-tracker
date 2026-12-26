import { textRef } from '@/lib/i18n/translate/text-ref';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { cantripTier } from '@/lib/utils/spells/model/dice';
import type {
    SpellEffect,
    TierDice,
    WeaponOverrideEffect,
} from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant, WeaponOverrideState } from '@/types/battle';
import type { TextRef } from '@/types/text';

export const isWeaponOverride = (e: SpellEffect): e is WeaponOverrideEffect =>
    e.kind === 'weaponOverride';

interface WeaponOverrideInput {
    participants: BattleParticipant[];
    caster: BattleParticipant;
    targetIds: string[];
    effects: WeaponOverrideEffect[];
    spell: { level: number };
    ability: ResolvedAbility;
    castLevel: number;
    round: number;
    rules: Ruleset;
    rng?: Rng;
}

const tierOf = (dice: TierDice | undefined, level: number) => {
    const picked = Array.isArray(dice) ? dice[cantripTier(level) - 1] : dice;

    return picked || undefined;
};

function freezeWeaponOverride(
    effect: WeaponOverrideEffect,
    input: Pick<WeaponOverrideInput, 'caster' | 'spell' | 'castLevel' | 'rules'>
): WeaponOverrideState {
    const { caster, spell, castLevel, rules } = input;

    const system = ruleSystemOf(rules);

    const level = caster.abilities.level;

    const key =
        effect.ability === 'spellcasting'
            ? system.magic.spellAbilityMod?.(caster)?.key
            : effect.ability;

    const boost = effect.upcastEvery
        ? Math.floor(
              system.magic.upcast.steps(spell.level, castLevel) /
                  effect.upcastEvery
          )
        : 0;

    const die = tierOf(effect.die, level);

    const extraDice = tierOf(effect.extraDice, level);

    return {
        appliesTo: effect.appliesTo,
        ...(key && { ability: key }),
        ...(die && { die }),
        ...(effect.damageType && { damageType: effect.damageType }),
        ...(extraDice && { extraDice }),
        ...(effect.extraDamageType && {
            extraDamageType: effect.extraDamageType,
        }),
        ...(effect.attackBonus !== undefined && {
            attackBonus: effect.attackBonus + boost,
        }),
        ...(effect.damageBonus !== undefined && {
            damageBonus: effect.damageBonus + boost,
        }),
        ...(effect.magical && { magical: true as const }),
    };
}

export function applyWeaponOverrides(input: WeaponOverrideInput): {
    participants: BattleParticipant[];
    messages: TextRef[];
} {
    const { caster, targetIds, effects, ability, round, rng } = input;

    let participants = input.participants;

    const messages: TextRef[] = [];

    effects.forEach((effect, n) => {
        const holders =
            effect.target === 'self' ? [caster.basicInfo.id] : targetIds;

        const rounds = durationRounds(effect.duration, caster, rng);

        const weaponOverride = freezeWeaponOverride(effect, input);

        for (const id of holders) {
            const holder = findParticipant(participants, id);

            if (!holder) continue;

            participants = replaceParticipant(
                participants,
                upsertTimedEffect(
                    holder,
                    {
                        timedKey: `${ability.key}#wo${n}@${caster.basicInfo.id}`,
                        name: ability.name,
                        type: 'buff',
                        rounds,
                        stackable: false,
                        source: effectSource(caster, ability),
                        weaponOverride,
                        ...(effect.consumeOnUse && {
                            consumeOn: 'ownAttack' as const,
                        }),
                    },
                    round
                )
            );

            messages.push(
                textRef('battleLog.spellFx.abilityGranted', {
                    holder: holder.basicInfo.name,
                    ability: ability.name,
                    spell: ability.name,
                })
            );
        }
    });

    return { participants, messages };
}
