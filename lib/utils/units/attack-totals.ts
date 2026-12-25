import { defaultAttackAbility } from '@/lib/utils/battle/attack/default-ability';
import { unitBattleAttacks } from '@/lib/utils/battle/participant/unit-attacks';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { Unit } from '@/types/units';

export interface UnitAttackTotals {
    attack: BattleAttack;
    toHit: number;
    damageMod: number;
}

type Attacking = Pick<
    Unit,
    | 'id'
    | 'attacks'
    | 'strength'
    | 'dexterity'
    | 'proficiencyBonus'
    | 'cr'
>;

function attackerOf(
    unit: Attacking,
    system: RuleSystemDefinition | undefined
): BattleParticipant {
    const { unitStatblock, damageModel } = system?.participant ?? {};

    const statblock = unitStatblock?.({ cr: unit.cr ?? null });

    return {
        basicInfo: { id: unit.id },
        abilities: {
            strength: unit.strength,
            dexterity: unit.dexterity,
            proficiencyBonus: unit.proficiencyBonus ?? 0,
            ...(statblock && damageModel && { damageModel }),
        },
    } as BattleParticipant;
}

/** Attacks with the totals the battle rolls: the stored bonus is only the part above ability and proficiency. A base without proficiency keeps the stored number. */
export function unitAttackTotals(
    unit: Attacking,
    system: RuleSystemDefinition | undefined
): UnitAttackTotals[] {
    const attacker = attackerOf(unit, system);

    const proficiency = system?.combat.proficiency;

    return unitBattleAttacks(unit).map((attack) => {
        const ability =
            system?.combat.attackAbility?.(attacker, attack, [attacker]) ??
            defaultAttackAbility(attacker, attack);

        const own = attack.attackBonus || 0;

        return {
            attack,
            toHit: proficiency
                ? own + ability.roll + proficiency.bonus(attacker)
                : own,
            damageMod: ability.damage,
        };
    });
}
