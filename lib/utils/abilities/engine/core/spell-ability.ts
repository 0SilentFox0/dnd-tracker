export const isSpellAbility = (ability: { key: string }): boolean =>
    ability.key.startsWith('spell:');
