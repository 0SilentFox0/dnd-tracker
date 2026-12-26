import { AttackType } from '@/lib/constants/battle';
import type { WeaponTrait } from '@/lib/constants/content/weapon-traits';
import type { BattleAttack } from '@/types/battle';

interface StoredUnitAttack {
    id?: string;
    name: string;
    attackBonus: number;
    damageDice: string;
    damageType: string;
    type?: string;
    targetType?: string;
    range?: string;
    properties?: string;
    maxTargets?: number;
    damageDistribution?: number[];
    guaranteedDamage?: number;
    traits?: WeaponTrait[];
    versatileDice?: string;
}

/** Old rows have no type: any range but five feet means a ranged attack */
export function unitAttackType(
    attack: Pick<StoredUnitAttack, 'type' | 'range'>
): AttackType {
    if (attack.type === AttackType.RANGED) return AttackType.RANGED;

    if (attack.type === AttackType.MELEE) return AttackType.MELEE;

    return attack.range && !/^5\s*(фт|ft)/i.test(attack.range)
        ? AttackType.RANGED
        : AttackType.MELEE;
}

export function unitBattleAttacks(unit: {
    id: string;
    attacks: unknown;
}): BattleAttack[] {
    const attacks = Array.isArray(unit.attacks)
        ? (unit.attacks as StoredUnitAttack[])
        : [];

    return attacks.map((attack, index) => ({
        id: attack.id || `${unit.id}-attack-${index}`,
        name: attack.name,
        type: unitAttackType(attack),
        attackBonus: attack.attackBonus,
        damageDice: attack.damageDice,
        damageType: attack.damageType,
        range: attack.range,
        properties: attack.properties,
        targetType:
            attack.targetType === 'aoe' || attack.targetType === 'target'
                ? attack.targetType
                : undefined,
        maxTargets: attack.maxTargets,
        damageDistribution: attack.damageDistribution,
        guaranteedDamage: attack.guaranteedDamage,
        ...(attack.traits && { traits: attack.traits }),
        ...(attack.versatileDice && { versatileDice: attack.versatileDice }),
    }));
}
