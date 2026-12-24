import type { MasteryTier } from '@/types/battle';

export type SpellCaster = { kind: 'hero' | 'unit'; level: number };

export type SpellDiceSource = { dice: number; groupId?: string | null };

export type MasteryOf = (
    groupId: string | null | undefined
) => MasteryTier | null;

export type SpellDice = { count: number; sides: number };

const SIDES_BY_MASTERY: Record<MasteryTier, number> = {
    basic: 6,
    advanced: 8,
    expert: 10,
};

export const cantripTier = (characterLevel: number) =>
    1 +
    (characterLevel >= 5 ? 1 : 0) +
    (characterLevel >= 11 ? 1 : 0) +
    (characterLevel >= 17 ? 1 : 0);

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

const unitSides = (level: number) => (level >= 10 ? 10 : level >= 5 ? 8 : 6);

export function spellDice(
    caster: SpellCaster,
    spell: SpellDiceSource,
    masteryOf: MasteryOf
): SpellDice {
    const level = Math.max(0, Math.floor(caster.level));

    if (caster.kind === 'unit')
        return {
            count: spell.dice > 0 ? spell.dice + Math.floor(level / 2) : 0,
            sides: unitSides(level),
        };

    const mastery = masteryOf(spell.groupId);

    return {
        count: spell.dice > 0 ? spell.dice + Math.floor(level / 3) : 0,
        sides: mastery ? SIDES_BY_MASTERY[mastery] : 6,
    };
}
