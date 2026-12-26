import { textRef } from '@/lib/i18n/translate/text-ref';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import { ABILITY_VARIABLES } from '@/lib/utils/abilities/engine/core/formula/variables';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import {
    GRANTED_ATTACK_PREFIX,
    syncGrantedAttacks,
} from '@/lib/utils/battle/participant/sources/granted-attacks';
import { chosenSpellOnly } from '@/lib/utils/battle/spell/cast/effect-queries';
import type { Outcome } from '@/lib/utils/battle/spell/cast/state';
import { spellAttackBonus } from '@/lib/utils/battle/spell/numbers/power';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    NaturalWeaponEffect,
    SpellEffect,
} from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

interface NaturalWeaponInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    outcomes?: ReadonlyMap<string, Outcome>;
    ability: ResolvedAbility;
    castId: string;
    round: number;
    optionIndex?: number;
}

const isNaturalWeapon = (e: SpellEffect): e is NaturalWeaponEffect =>
    e.kind === 'naturalWeapon';

export function grantedAttackOf(
    effect: NaturalWeaponEffect,
    caster: BattleParticipant,
    rules: Ruleset,
    id: string
): BattleAttack {
    const { range, ability, magical, type, ...base } = effect.attack;

    const mod =
        ability === 'spellcasting'
            ? (ruleSystemOf(rules).magic.spellAbilityMod?.(caster)?.mod ?? 0)
            : ability
              ? (ABILITY_VARIABLES[`${ability.slice(0, 3)}_mod`]?.(caster) ?? 0)
              : 0;

    return {
        ...base,
        id,
        type: type ?? 'melee',
        ...(range && { range }),
        ...(ability === 'spellcasting' && {
            attackBonus: spellAttackBonus(caster, rules),
        }),
        ...(mod && { damageBonus: mod }),
        ...(magical && { properties: 'magical' }),
    };
}

export function applyNaturalWeapons({
    flow,
    effects,
    casterId,
    targetIds,
    outcomes,
    ability,
    castId,
    round,
    optionIndex,
}: NaturalWeaponInput): void {
    const weapons = chosenSpellOnly(effects, optionIndex).filter(
        isNaturalWeapon
    );

    weapons.forEach((effect, n) => {
        const holders =
            effect.target === 'self'
                ? [casterId]
                : targetIds.filter((id) => {
                      const o = outcomes?.get(id);

                      return !o || (!o.skip && !o.negateEffects);
                  });

        const owner = findParticipant(flow.ps, casterId);

        if (!owner) return;

        const rounds = durationRounds(effect.duration, owner, flow.ctx.rng);

        const attack = grantedAttackOf(
            effect,
            owner,
            flow.ctx.rules,
            `${GRANTED_ATTACK_PREFIX}${castId}:${n}`
        );

        for (const id of holders) {
            const holder = findParticipant(flow.ps, id);

            if (!holder) continue;

            const next = upsertTimedEffect(
                holder,
                {
                    timedKey: `${ability.key}#nw${n}@${casterId}`,
                    name: ability.name,
                    type: 'buff',
                    rounds,
                    stackable: false,
                    source: effectSource(owner, ability),
                    grantedAttacks: [attack],
                },
                round
            );

            flow.ps = replaceParticipant(flow.ps, syncGrantedAttacks(next));
            flow.messages.push(
                textRef('battleLog.spellFx.abilityGranted', {
                    holder: holder.basicInfo.name,
                    ability: effect.attack.name,
                    spell: ability.name,
                })
            );
        }
    });
}
