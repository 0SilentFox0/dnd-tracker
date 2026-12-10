import type { Ability, Condition, Effect } from '@/lib/utils/abilities/schema';

type Rung = 1 | 2 | 3;

const RUNGS = [3, 2, 1] as const;

// Rung marks decay top-first: a higher rung is never the last one standing.
const MARK_ROUNDS = [
    [4, 3, 2],
    [5, 4, 3],
    [6, 5, 4],
] as const;

const MELEE_BONUS = [5, 6, 8] as const;

const ATTACK_BONUS = [1, 1, 2] as const;

const ALL_BONUS = [8, 10, 12] as const;

const RALLY_PERCENT = [10, 12, 15] as const;

const RALLY_RUNGS = [1, 2, 2] as const;

const HOWL_MORALE = [0, -1, -2] as const;

const HOWL_RUNGS = [0, 1, 2] as const;

const BERSERK = { melee: 25, resistance: 15, rounds: 3 } as const;

const ABSOLUTE_MARK_ROUNDS = [5, 4] as const;

const ABSOLUTE = { crit: -1, damage: 5 } as const;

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
    rungRounds: readonly number[];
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

export const ORC_BERSERK = BERSERK;

export const ORC_ABSOLUTE = {
    ...ABSOLUTE,
    markRounds: ABSOLUTE_MARK_ROUNDS,
} as const;

export function orcParams(i: number): OrcLevelParams {
    return {
        rungRounds: MARK_ROUNDS[i],
        meleeBonus: MELEE_BONUS[i],
        attackBonus: ATTACK_BONUS[i],
        allBonus: ALL_BONUS[i],
        rallyPercent: RALLY_PERCENT[i],
        rallyRungs: RALLY_RUNGS[i],
        howlMorale: HOWL_MORALE[i],
        howlRungs: HOWL_RUNGS[i],
        hasHowl: i >= 1,
        hasBerserk: i === 2,
    };
}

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
    i: number,
    names: OrcNames
): Ability[] {
    return RUNGS.map((n): Ability => ({
        id: `orcs-rage-${kind}-${n}-${level}`,
        name: names.rung[n - 1],
        trigger:
            kind === 'hit'
                ? { event: 'hit', role: 'attacker' }
                : { event: 'kill', role: 'killerSide' },
        condition: rungCondition(n),
        effects: [rageMark(n, MARK_ROUNDS[i][n - 1])],
    }));
}

function thresholds(
    level: string,
    i: number,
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
                percent: MELEE_BONUS[i],
                target: 'allAllies',
            },
        ]),
        passive(2, [
            {
                kind: 'modifyStat',
                stat: 'attackBonus',
                flat: ATTACK_BONUS[i],
                target: 'allAllies',
            },
        ]),
        passive(3, [
            {
                kind: 'damageBonus',
                filter: { kind: 'all' },
                percent: ALL_BONUS[i],
                target: 'allAllies',
            },
        ]),
    ];
}

function warcries(
    level: string,
    i: number,
    names: OrcNames
): Ability[] {
    const rounds = MARK_ROUNDS[i];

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
                    percent: RALLY_PERCENT[i],
                    target: 'allAllies',
                    duration: { rounds: 2 },
                },
                ...rageMarks(RALLY_RUNGS[i], rounds),
            ],
        },
    ];

    if (i >= 1)
        out.push({
            id: `orcs-warcry-howl-${level}`,
            name: names.howl,
            trigger: { event: 'bonusAction' },
            limits: { cooldownRounds: 3 },
            effects: [
                {
                    kind: 'changeMorale',
                    delta: HOWL_MORALE[i],
                    target: 'allEnemies',
                },
                ...rageMarks(HOWL_RUNGS[i], rounds),
            ],
        });

    if (i === 2)
        out.push({
            id: `orcs-warcry-berserk-${level}`,
            name: names.berserk,
            trigger: { event: 'bonusAction' },
            limits: { perBattle: 1 },
            effects: [
                {
                    kind: 'damageBonus',
                    filter: { kind: 'melee' },
                    percent: BERSERK.melee,
                    target: 'self',
                    duration: { rounds: BERSERK.rounds },
                },
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'all',
                    percent: BERSERK.resistance,
                    duration: { rounds: BERSERK.rounds },
                },
                ...rageMarks(3, rounds),
            ],
        });

    return out;
}

export function orcWarcryAbilities(
    level: string,
    i: number,
    names: OrcNames
): Ability[] {
    return [
        ...warcries(level, i, names),
        ...ladder('hit', level, i, names),
        ...ladder('kill', level, i, names),
        ...thresholds(level, i, names),
    ];
}

export function orcAbsoluteRageAbilities(names: OrcNames): Ability[] {
    return [
        {
            id: 'orcs-absolute-rage',
            name: names.absoluteStart,
            trigger: { event: 'battleStart' },
            effects: rageMarks(2, ABSOLUTE_MARK_ROUNDS),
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
                    flat: ABSOLUTE.crit,
                    target: 'allAllies',
                },
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    percent: ABSOLUTE.damage,
                    target: 'allAllies',
                },
            ],
        },
    ];
}
