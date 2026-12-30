import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { SPELL_GROUP_FALLBACK_COLOR } from '@/lib/constants/spells/groups';
import type { SpellSlotProgression } from '@/types/content/races';

export const DEFAULT_SPELL_SLOT_PROGRESSION: SpellSlotProgression[] = [
    1, 2, 3, 4, 5,
].map((level) => ({ level, slots: 0 }));

export const SPELL_IDS_QUERY_MAX = 200;

export const MAX_SPELL_LEVEL = 9;

/** The highest rank any system may have; request schemas admit it */
export const SPELL_RANK_CAP = 10;

export const ROMAN_NUMERALS = [
    '0',
    'I',
    'II',
    'III',
    'IV',
    'V',
    'VI',
    'VII',
    'VIII',
    'IX',
    'X',
] as const;

export function spellLevelName(
    level: number,
    t: (key: string) => string
): string {
    return level >= 0 && level <= SPELL_RANK_CAP
        ? t(`spellLevels.${level}`)
        : String(level);
}

/** A longer reason not to cast is cut in the footer, so the page says it in full */
export const CAST_REASON_FOOTER_FITS = 80;

/** Ribbon silk of the levels I to IX after the cantrips: from calm to rich */
export const SPELL_LEVEL_SILK = [
    '#5d6b7d',
    '#56793f',
    '#1f7a6d',
    '#2a639c',
    '#4a48a8',
    '#75429b',
    '#9c3577',
    '#a92f3d',
    '#ae5522',
    '#94701a',
] as const;

export function spellLevelRoman(level: number): string {
    return ROMAN_NUMERALS[Math.max(0, level)] ?? String(level);
}

export function spellSchoolColor(
    group: { color?: string | null } | null | undefined
): string {
    return group?.color || SPELL_GROUP_FALLBACK_COLOR;
}

export const SPELL_COST_KEYS = [
    'action',
    'bonusAction',
    'reaction',
    'long',
] as const;

export const SPELL_TARGETING_KINDS = [
    'enemy',
    'ally',
    'self',
    'allyDead',
    'allAlliesDead',
    'area',
    'template',
    'allAllies',
    'allEnemies',
    'everyone',
] as const;

export const TEMPLATE_SHAPE_KEYS = [
    'circle',
    'cube',
    'cone',
    'line',
    'cross',
    'emanation',
] as const;

export const SPELL_SAVE_ON_SUCCESS_KEYS = ['half', 'none'] as const;

export const SPELL_NAME_MAX = 100;

export const ZONE_MAX_ROUNDS = MAX_DURATION_ROUNDS;

export const TARGETING_BOUNDS = {
    range: [5, 600],
    size: [5, 300],
    maxTargets: [1, 20],
    zoneRounds: [1, ZONE_MAX_ROUNDS],
} as const;

export const SUMMON_COUNT_BOUNDS = [1, 10] as const;

export const GRAPPLED_BY_CASTER = 'grappledByCaster';

export const SPELL_LIST_LIMITS = { count: 20, length: 40 } as const;
