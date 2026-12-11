import type { Ability, Condition, Effect } from '@/lib/utils/abilities/schema';

type Rung = 1 | 2 | 3;

const RUNGS = [3, 2, 1] as const;

export interface OrcNames {
    rung: readonly [string, string, string];
    bonus: readonly [string, string, string];
    rally: string;
    howl: string;
    berserk: string;
    absoluteStart: string;
    absoluteFrenzy: string;
}

export interface OrcLevelParams {
    rungRounds: readonly [number, number, number];
    meleeBonus: number;
    attackBonus: number;
    allBonus: number;
    rallyPercent: number;
    rallyRungs: number;
    howlMorale: number;
    howlRungs: number;
    hasHowl: boolean;
    hasBerserk: boolean;
}

// Each rung fades on its own clock, so a lower rung can expire while a higher one is still up.
const LEVELS: readonly OrcLevelParams[] = [
    {
        rungRounds: [4, 3, 2],
        meleeBonus: 5,
        attackBonus: 1,
        allBonus: 8,
        rallyPercent: 10,
        rallyRungs: 1,
        howlMorale: 0,
        howlRungs: 0,
        hasHowl: false,
        hasBerserk: false,
    },
    {
        rungRounds: [5, 4, 3],
        meleeBonus: 6,
        attackBonus: 1,
        allBonus: 10,
        rallyPercent: 12,
        rallyRungs: 2,
        howlMorale: -1,
        howlRungs: 1,
        hasHowl: true,
        hasBerserk: false,
    },
    {
        rungRounds: [6, 5, 4],
        meleeBonus: 8,
        attackBonus: 2,
        allBonus: 12,
        rallyPercent: 15,
        rallyRungs: 2,
        howlMorale: -2,
        howlRungs: 2,
        hasHowl: true,
        hasBerserk: true,
    },
];

export const ORC_BERSERK = { melee: 25, resistance: 15, rounds: 3 } as const;

export const ORC_ABSOLUTE = {
    crit: -1,
    damage: 5,
    markRounds: [5, 4],
} as const;

export const orcParams = (i: number): OrcLevelParams => LEVELS[i];

const has = (n: number): Condition => ({
    type: 'hasMark',
    who: 'self',
    markId: `rage-${n}`,
});

const rungCondition = (n: Rung): Condition =>
    n === 1
        ? { type: 'not', condition: has(1) }
        : {
              type: 'all',
              conditions: [has(n - 1), { type: 'not', condition: has(n) }],
          };

const rageMark = (n: number, rounds: number): Effect => ({
    kind: 'mark',
    markId: `rage-${n}`,
    duration: { rounds },
    target: 'self',
    positive: true,
});

const rageMarks = (count: number, rounds: readonly number[]): Effect[] =>
    Array.from({ length: count }, (_, k) => rageMark(k + 1, rounds[k]));

// Order matters: rungs are listed top-down so one event advances exactly one rung.
function ladder(
    kind: 'hit' | 'kill',
    level: string,
    p: OrcLevelParams,
    names: OrcNames
): Ability[] {
    return RUNGS.map(
        (n): Ability => ({
            id: `orcs-rage-${kind}-${n}-${level}`,
            name: names.rung[n - 1],
            trigger:
                kind === 'hit'
                    ? { event: 'hit', role: 'attacker' }
                    : { event: 'kill', role: 'killerSide' },
            condition: rungCondition(n),
            effects: [rageMark(n, p.rungRounds[n - 1])],
        })
    );
}

function thresholds(
    level: string,
    p: OrcLevelParams,
    names: OrcNames
): Ability[] {
    const passive = (n: Rung, effects: Effect[]): Ability => ({
        id: `orcs-rage-bonus-${n}-${level}`,
        name: names.bonus[n - 1],
        trigger: { event: 'passive' },
        condition: has(n),
        effects,
    });

    return [
        passive(1, [
            {
                kind: 'damageBonus',
                filter: { kind: 'melee' },
                percent: p.meleeBonus,
                target: 'allAllies',
            },
        ]),
        passive(2, [
            {
                kind: 'modifyStat',
                stat: 'attackBonus',
                flat: p.attackBonus,
                target: 'allAllies',
            },
        ]),
        passive(3, [
            {
                kind: 'damageBonus',
                filter: { kind: 'all' },
                percent: p.allBonus,
                target: 'allAllies',
            },
        ]),
    ];
}

function warcries(
    level: string,
    p: OrcLevelParams,
    names: OrcNames
): Ability[] {
    const out: Ability[] = [
        {
            id: `orcs-warcry-rally-${level}`,
            name: names.rally,
            trigger: { event: 'bonusAction' },
            limits: { perBattle: 2 },
            effects: [
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    percent: p.rallyPercent,
                    target: 'allAllies',
                    duration: { rounds: 2 },
                },
                ...rageMarks(p.rallyRungs, p.rungRounds),
            ],
        },
    ];

    if (p.hasHowl)
        out.push({
            id: `orcs-warcry-howl-${level}`,
            name: names.howl,
            trigger: { event: 'bonusAction' },
            limits: { cooldownRounds: 2 },
            effects: [
                {
                    kind: 'changeMorale',
                    delta: p.howlMorale,
                    target: 'allEnemies',
                },
                ...rageMarks(p.howlRungs, p.rungRounds),
            ],
        });

    if (p.hasBerserk)
        out.push({
            id: `orcs-warcry-berserk-${level}`,
            name: names.berserk,
            trigger: { event: 'bonusAction' },
            limits: { perBattle: 1 },
            effects: [
                {
                    kind: 'damageBonus',
                    filter: { kind: 'melee' },
                    percent: ORC_BERSERK.melee,
                    target: 'self',
                    duration: { rounds: ORC_BERSERK.rounds },
                },
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'all',
                    percent: ORC_BERSERK.resistance,
                    duration: { rounds: ORC_BERSERK.rounds },
                },
                ...rageMarks(3, p.rungRounds),
            ],
        });

    return out;
}

export function orcWarcryAbilities(
    level: string,
    i: number,
    names: OrcNames
): Ability[] {
    const p = orcParams(i);

    return [
        ...warcries(level, p, names),
        ...ladder('hit', level, p, names),
        ...ladder('kill', level, p, names),
        ...thresholds(level, p, names),
    ];
}

export function orcAbsoluteRageAbilities(names: OrcNames): Ability[] {
    return [
        {
            id: 'orcs-absolute-rage',
            name: names.absoluteStart,
            trigger: { event: 'battleStart' },
            effects: rageMarks(2, ORC_ABSOLUTE.markRounds),
        },
        {
            id: 'orcs-absolute-rage-frenzy',
            name: names.absoluteFrenzy,
            trigger: { event: 'passive' },
            condition: has(3),
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'critThreshold',
                    flat: ORC_ABSOLUTE.crit,
                    target: 'allAllies',
                },
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    percent: ORC_ABSOLUTE.damage,
                    target: 'allAllies',
                },
            ],
        },
    ];
}
