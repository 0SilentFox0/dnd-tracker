import { getProficiencyBonus } from '@/lib/utils/common/calculations';
import { D20_META } from '@/systems/d20/meta';

const XP_BY_CR: ReadonlyArray<readonly [number, number]> = [
    [0, 10],
    [0.125, 25],
    [0.25, 50],
    [0.5, 100],
    [1, 200],
    [2, 450],
    [3, 700],
    [4, 1100],
    [5, 1800],
    [6, 2300],
    [7, 2900],
    [8, 3900],
    [9, 5000],
    [10, 5900],
    [11, 7200],
    [12, 8400],
    [13, 10000],
    [14, 11500],
    [15, 13000],
    [16, 15000],
    [17, 18000],
    [18, 20000],
    [19, 22000],
    [20, 25000],
    [21, 33000],
    [22, 41000],
    [23, 50000],
    [24, 62000],
    [25, 75000],
    [26, 90000],
    [27, 105000],
    [28, 120000],
    [29, 135000],
    [30, 155000],
];

const XP_MAP = new Map(XP_BY_CR);

export const xpForChallenge = (cr: number): number => XP_MAP.get(cr) ?? 0;

export const proficiencyForChallenge = (cr: number): number =>
    getProficiencyBonus(Math.max(1, Math.ceil(cr)));

export const CHALLENGE_OPTIONS = D20_META.vocab.unitRatings.map(
    ({ id, value }) => ({ value: String(value), label: id })
);
