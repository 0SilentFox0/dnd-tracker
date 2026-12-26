import { cantripTier, type SpellDice } from '@/lib/utils/systems-kit/spells';

export function spellDice5e(
    spell: {
        dice: number;
        level: number;
        dieSides?: number;
        upcastDice?: number;
    },
    characterLevel: number,
    castLevel: number
): SpellDice {
    const sides = spell.dieSides ?? 6;

    if (spell.dice <= 0) return { count: 0, sides };

    if (spell.level === 0) {
        return { count: spell.dice * cantripTier(characterLevel), sides };
    }

    return {
        count:
            spell.dice +
            (spell.upcastDice ?? 0) * Math.max(0, castLevel - spell.level),
        sides,
    };
}
