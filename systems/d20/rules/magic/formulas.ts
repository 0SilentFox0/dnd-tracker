export function getSpellSaveDC(
    proficiencyBonus: number,
    abilityModifier: number,
    base = 8
): number {
    return base + proficiencyBonus + abilityModifier;
}

export function getSpellAttackBonus(
    proficiencyBonus: number,
    abilityModifier: number
): number {
    return proficiencyBonus + abilityModifier;
}
