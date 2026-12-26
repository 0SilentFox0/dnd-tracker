import { AttackType } from '@/lib/constants/battle';
import type { AbilityKey } from '@/types/characters';

export function getAbilityModifier(score: number): number {
    return Math.floor((score - 10) / 2);
}

export function getProficiencyBonus(level: number): number {
    return Math.ceil(level / 4) + 1;
}

export function isHit(attackRoll: number, targetAC: number): boolean {
    return attackRoll >= targetAC;
}

type AttackAbilities = {
    strength: number;
    dexterity: number;
    primaryAbility?: AbilityKey | null;
} & Partial<Record<AbilityKey, number>>;

export const abilityKeyModifier = (
    abilities: Partial<Record<AbilityKey, number>>,
    key: AbilityKey
): number => getAbilityModifier(abilities[key] ?? 10);

export function attackAbilityKey(
    abilities: { primaryAbility?: AbilityKey | null },
    attackType: AttackType | string
): AbilityKey {
    return (
        abilities.primaryAbility ??
        (attackType === AttackType.MELEE ? 'strength' : 'dexterity')
    );
}

export function getAttackAbilityModifier(
    abilities: AttackAbilities,
    attackType: AttackType | string
): number {
    return getAbilityModifier(
        abilities[attackAbilityKey(abilities, attackType)] ?? 10
    );
}
