import type { AbilityKey } from '@/lib/constants/abilities';
import {
    hasShield,
    textRef,
    wornArmorCategory,
} from '@/lib/utils/battle/kit';
import trainingWords from '@/systems/d20/constants/training-words.json';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export const ARMOR_PENALTY_LABEL = textRef('battleLog.rollMode.armorPenalty');

export type ArmorProficiency = {
    light: boolean;
    medium: boolean;
    heavy: boolean;
    shield: boolean;
};

export type WeaponProficiency = {
    simple: boolean;
    martial: boolean;
    martialTraits: string[];
};

type TrainingWord = keyof typeof trainingWords;

/** The lists of a class are free text in the language of its campaign: a word is known by its stem in either language. */
const names = (line: string, word: TrainingWord) =>
    trainingWords[word].some((stem) =>
        new RegExp(`(?<!\\p{L})${stem}`, 'iu').test(line)
    );

const has = (lines: readonly string[], word: TrainingWord) =>
    lines.some((l) => names(l, word));

export function parseArmorProficiency(
    lines: readonly string[]
): ArmorProficiency {
    return {
        light: has(lines, 'light'),
        medium: has(lines, 'medium'),
        heavy: has(lines, 'heavy'),
        shield: has(lines, 'shield'),
    };
}

export function parseWeaponProficiency(
    lines: readonly string[]
): WeaponProficiency {
    const martialLines = lines.filter((l) => names(l, 'martial'));

    const restricted = martialLines.filter((l) => names(l, 'property'));

    const full = martialLines.some((l) => !names(l, 'property'));

    const martialTraits = restricted.flatMap((l) =>
        (['finesse', 'light'] as const).filter((t) => names(l, t))
    );

    return { simple: has(lines, 'simple'), martial: full, martialTraits };
}

const listed = (p: BattleParticipant) => p.abilities.proficiencies;

export function isArmorProficient(p: BattleParticipant): boolean {
    const prof = listed(p);

    if (!prof) return true;

    const known = parseArmorProficiency(prof.armor);

    const worn = wornArmorCategory(p);

    return worn === 'none' || known[worn];
}

export function isShieldProficient(p: BattleParticipant): boolean {
    const prof = listed(p);

    return !prof || parseArmorProficiency(prof.armor).shield;
}

export function armorPenalty(p: BattleParticipant): boolean {
    const prof = listed(p);

    if (!prof) return false;

    return !isArmorProficient(p) || (hasShield(p) && !isShieldProficient(p));
}

export function armorPenaltyAffects(ability: AbilityKey): boolean {
    return ability === 'strength' || ability === 'dexterity';
}

export const armorHindrance = (
    p: BattleParticipant,
    ability: () => AbilityKey
): typeof ARMOR_PENALTY_LABEL | null =>
    armorPenalty(p) && armorPenaltyAffects(ability())
        ? ARMOR_PENALTY_LABEL
        : null;

export function isWeaponProficient(
    p: BattleParticipant,
    attack: Pick<BattleAttack, 'weaponCategory' | 'traits'>
): boolean {
    const prof = listed(p);

    if (!prof || !attack.weaponCategory) return true;

    const known = parseWeaponProficiency(prof.weapons);

    if (attack.weaponCategory === 'simple') return known.simple;

    return (
        known.martial ||
        known.martialTraits.some((t) =>
            (attack.traits as readonly string[] | undefined)?.includes(t)
        )
    );
}
