// The module-against-scale table of the stage 4 spec: every case is played on both sides
import { afterAll, describe, expect, it, vi } from 'vitest';

import {
    ability,
    ALLOWED,
    type Battle,
    type Diff,
    packFile,
    parity,
    type Scenario,
    SWORD,
    unexpected,
    writeReport,
} from './harness';
import { recording } from './recording';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { resolveAbilities } from '@/lib/utils/abilities/build/resolve';
import { skillAbilities } from '@/lib/utils/abilities/read';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { buildInlineSummon } from '@/lib/utils/battle/summon/inline-summon';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/utils/rules/scales/ready/switch', () => ({ TAKEN_OVER: [] }));

const { ENEMY } = ParticipantSide;

const all: Diff[] = [];

const record = recording('table.recorded');

afterAll(() => {
    record.write();
    writeReport(all, 'table');
});

async function same(
    name: string,
    scenario: Scenario,
    patch: Record<string, unknown> = {}
) {
    const out = await parity(record, name, scenario, patch);

    all.push(...out.diffs);

    expect(
        unexpected(out.diffs).slice(0, 10),
        `${name}: ${unexpected(out.diffs).length} differences`
    ).toEqual([]);

    return out;
}

interface Duel {
    morale?: number;
    hero?: ResolvedAbility[];
    ally?: ResolvedAbility[];
    foe?: ResolvedAbility[];
    die?: number;
    heroFirst?: boolean;
    foeHp?: number;
    heroHp?: number;
}

const field = (b: Battle, d: Duel) => [
    b.hero({
        id: 'foe',
        side: ENEMY,
        initiative: 20,
        abilities: d.foe,
        hp: d.foeHp,
    }),
    b.hero({
        id: 'hero',
        initiative: d.heroFirst ? 30 : 10,
        morale: d.morale,
        abilities: d.hero,
        hp: d.heroHp,
    }),
    ...(d.ally
        ? [b.hero({ id: 'ally', initiative: 5, abilities: d.ally })]
        : []),
];

/** Three rounds of turns, nobody acting */
const duel =
    (d: Duel): Scenario =>
    async (b) => {
        b.forcedDie = d.die;
        await b.start(field(b, d));
        await b.play(8);
    };

/** Everybody attacks the first of the other side */
const brawl =
    (d: Duel, turns = 8): Scenario =>
    async (b) => {
        b.forcedDie = d.die;
        await b.start(field(b, d));
        await b.play(turns, (actor) => attackFirst(b, actor));
    };

async function attackFirst(b: Battle, actor: BattleParticipant) {
    const target = b.ctx.participants.find(
        (p) =>
            p.basicInfo.side !== actor.basicInfo.side &&
            p.combatStats.status === 'active'
    );

    if (target)
        await b.strike(
            actor.basicInfo.id,
            target.basicInfo.id,
            SWORD,
            20,
            () => 4
        );
}

const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);

const D10 = range(1, 10);

const CAP_10 = { morale: { enabled: true, cap: 10 } };

describe('every value and face', () => {
    it.each(range(-10, 10))(
        'morale %i with a cap of 10',
        async (morale) => {
            for (const die of D10)
                await same(
                    `value ${morale} d10 ${die}`,
                    duel({ morale, die }),
                    CAP_10
                );
        },
        60_000
    );
});

const FLAGS = [
    { flag: 'minMorale', value: 1 },
    { flag: 'noNegativeMorale' },
    { flag: 'ignoreMorale' },
    { flag: 'moraleChance', percent: 10 },
    { flag: 'moraleChance', percent: 25 },
    { flag: 'moraleChance', percent: 100 },
] as const;

const HOLDERS = ['self', 'ally'] as const;

const HELD = FLAGS.flatMap((flag) =>
    HOLDERS.map((holder) => ({ ...flag, holder }))
);

type Held = (typeof HELD)[number];

const nameOf = (h: Held) =>
    `${h.flag}${'percent' in h ? h.percent : ''} from ${h.holder}`;

function flagged(held: readonly Held[], who: Held['holder']) {
    return held
        .map(({ holder, ...flag }, i) =>
            holder === who
                ? ability(
                      [
                          {
                              kind: 'flag',
                              ...flag,
                              ...(who === 'ally' && { target: 'allAllies' }),
                          },
                      ],
                      { id: `flag-${who}-${i}` }
                  )
                : null
        )
        .filter((a): a is ResolvedAbility => a !== null);
}

const PAIRS = HELD.flatMap((a, i) =>
    [null, ...HELD.slice(i + 1)].map((b) => (b ? [a, b] : [a]))
);

describe('flags, own and from an ally, in pairs', () => {
    it.each(PAIRS.map((p) => [p.map(nameOf).join(' + '), p] as const))(
        '%s',
        async (name, held) => {
            for (const morale of [-3, 0, 1, 3])
                for (const die of [1, 5, 10])
                    await same(
                        `${name}, morale ${morale}, d10 ${die}`,
                        duel({
                            morale,
                            die,
                            hero: flagged(held, 'self'),
                            ally: flagged(held, 'ally'),
                        })
                    );
        },
        60_000
    );
});

const aura = (flat: number, target: string, id = `aura-${target}`) =>
    ability([{ kind: 'modifyStat', stat: 'morale', flat, target }], { id });

const AT_START: [string, Duel][] = [
    ['allies', { ally: [aura(2, 'allAllies')] }],
    ['enemies', { foe: [aura(-2, 'allEnemies')] }],
    ['self', { hero: [aura(1, 'self')] }],
    [
        'both ways at the cap',
        {
            morale: 3,
            ally: [aura(3, 'allAllies')],
            foe: [aura(-2, 'allEnemies')],
        },
    ],
];

describe('auras', () => {
    it.each(AT_START)('at the start: %s', async (name, d) => {
        for (const die of [1, 6, 10])
            await same(`aura ${name} d10 ${die}`, duel({ ...d, die }));
    });

    const near =
        (kind: 'enters' | 'leaves' | 'owner falls'): Scenario =>
        async (b) => {
            const far = { x: 9, y: 9 };

            const by = { x: 1, y: 0 };

            await b.start(
                [
                    b.hero({
                        id: 'foe',
                        side: ENEMY,
                        initiative: 20,
                        at: { x: 2, y: 0 },
                        abilities: [aura(-2, 'nearbyEnemies')],
                    }),
                    b.hero({
                        id: 'hero',
                        at: kind === 'enters' ? far : by,
                    }),
                ],
                testMap(10)
            );

            b.forcedDie = 1;
            await b.play(6, async (actor) => {
                if (b.ctx.scene.round !== 2 || actor.basicInfo.id !== 'foe')
                    return;

                b.patch((ps) =>
                    ps.map((p) => {
                        if (kind === 'owner falls')
                            return p.basicInfo.id === 'foe'
                                ? {
                                      ...p,
                                      combatStats: {
                                          ...p.combatStats,
                                          currentHp: 0,
                                          status: 'dead' as const,
                                      },
                                  }
                                : p;

                        return p.basicInfo.id === 'hero'
                            ? {
                                  ...p,
                                  battleData: {
                                      ...p.battleData,
                                      position: kind === 'enters' ? by : far,
                                  },
                              }
                            : p;
                    })
                );
                await b.settle();
            });
        };

    it.each(['enters', 'leaves', 'owner falls'] as const)(
        'nearby: %s',
        async (kind) => {
            await same(`nearby ${kind}`, near(kind));
        }
    );
});

describe('a timed change that runs out', () => {
    it.each([
        ['up', 2],
        ['down', -2],
    ] as const)('%s', async (name, flat) => {
        const timed = ability(
            [
                {
                    kind: 'modifyStat',
                    stat: 'morale',
                    flat,
                    duration: { rounds: 1 },
                    target: 'self',
                },
            ],
            { id: 'timed', trigger: { event: 'bonusAction' } }
        );

        await same(`timed ${name}`, async (b) => {
            b.forcedDie = 1;
            await b.start(field(b, { hero: [timed], heroFirst: true }));

            let used = false;

            await b.play(8, async (actor) => {
                if (used || actor.basicInfo.id !== 'hero') return;

                used = true;
                await b.use('bonusAction', 'hero', 'skill:timed:timed', [
                    'hero',
                ]);
            });
        });
    });
});

interface PackRow {
    slug: string;
    abilities?: {
        id: string;
        trigger: { event: string; school?: string };
        effects: { kind: string }[];
    }[];
}

/** Every `changeMorale` ability of the template, as it is stored */
const CHANGERS = ['artifacts', 'artifact-sets', 'skills'].flatMap((file) =>
    packFile<PackRow[]>(file).flatMap((row) =>
        (row.abilities ?? [])
            .filter((a) => a.effects.some((e) => e.kind === 'changeMorale'))
            .map((a) => ({ slug: row.slug, raw: a }))
    )
);

const changer = ({ slug, raw }: (typeof CHANGERS)[number]) =>
    resolveAbilities(
        { type: 'skill', id: slug, name: slug },
        skillAbilities({ id: slug, abilities: [raw] })
    );

describe('changeMorale from every trigger of the template', () => {
    it('the template has them', () => {
        expect(CHANGERS.length).toBeGreaterThanOrEqual(9);
    });

    it.each(
        CHANGERS.map((c) => [`${c.slug} ${c.raw.trigger.event} ${c.raw.id}`, c] as const)
    )('%s', async (name, c) => {
        await same(name, async (b) => {
            b.forcedDie = 6;

            // one foe falls to a hit, so that a kill happens
            await b.start([
                ...field(b, {
                    hero: changer(c),
                    heroFirst: true,
                    foeHp: 3,
                    heroHp: 6,
                    ally: [],
                }),
                b.hero({ id: 'foe2', side: ENEMY, initiative: 1 }),
            ]);

            await b.play(6, async (actor) => {
                if (actor.basicInfo.id !== 'hero') return attackFirst(b, actor);

                const { event } = c.raw.trigger;

                if (event === 'action')
                    await b.use(
                        'action',
                        'hero',
                        `skill:${c.slug}:${c.raw.id}`,
                        ['foe2']
                    );
                else if (event === 'spellCast')
                    await b.emit({
                        type: 'spellCast',
                        phase: 'after',
                        actorId: 'hero',
                        targetIds: ['foe2'],
                        school: c.raw.trigger.school,
                    });
                else await attackFirst(b, actor);
            });
        });
    });
});

const immuneToFear = ability(
    [{ kind: 'flag', flag: 'conditionImmunity', conditions: ['fear'] }],
    { id: 'fearless' }
);

const scare = ability(
    [{ kind: 'changeMorale', delta: -2, target: 'allEnemies' }],
    { id: 'scare', trigger: { event: 'roundStart' } }
);

const extra = ability([{ kind: 'extraTurn', target: 'self' }], {
    id: 'again',
    trigger: { event: 'bonusAction' },
});

/** The hero under an effect of the battle from the start */
const under =
    (
        change: (p: BattleParticipant) => BattleParticipant,
        morale: number
    ): Scenario =>
    async (b) => {
        b.forcedDie = morale > 0 ? 10 : 1;

        await b.start(
            field(b, { morale }).map((p) =>
                p.basicInfo.id === 'hero' ? change(p) : p
            )
        );
        await b.play(8);
    };

const withData = (
    p: BattleParticipant,
    data: Partial<BattleParticipant['battleData']>
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, ...data },
});

const effectOn = (p: BattleParticipant, effects: object[]) =>
    withData(p, {
        activeEffects: [
            makeEffect('held', { duration: 2, effects: effects as never }),
        ],
    });

const PARALYZED = [
    { type: 'disable_melee_attacks' },
    { type: 'disable_ranged_attacks' },
    { type: 'disable_spell_casting' },
];

describe('states of the actor', () => {
    it.each([-3, 3])('immunity to fear, morale %i', async (morale) => {
        await same(
            `fear ${morale}`,
            duel({
                morale,
                die: 1,
                hero: [immuneToFear],
                foe: [scare],
            })
        );
    });

    it.each([-3, 3])('paralyzed, morale %i', async (morale) => {
        await same(
            `paralyzed ${morale}`,
            under((p) => effectOn(p, PARALYZED), morale)
        );
    });

    it.each([-3, 3])('berserk, morale %i', async (morale) => {
        await same(
            `berserk ${morale}`,
            under((p) => effectOn(p, [{ type: 'berserk', value: 50 }]), morale)
        );
    });

    it.each([-3, 3])('flying, morale %i', async (morale) => {
        await same(
            `flying ${morale}`,
            under(
                (p) =>
                    withData(p, {
                        airborne: { since: 1, percent: 0, name: 'Fly' },
                    }),
                morale
            )
        );
    });

    it.each([-3, 3])('the first turn of the battle, morale %i', async (m) => {
        for (const die of [1, 10])
            await same(
                `first turn ${m} d10 ${die}`,
                duel({ morale: m, die, heroFirst: true })
            );
    });

    it.each([0, 3])('an extra turn of its own, morale %i', async (morale) => {
        await same(`extra turn ${morale}`, async (b) => {
            b.forcedDie = 10;
            await b.start(field(b, { morale, hero: [extra] }));
            await b.play(8, async (actor) => {
                if (actor.basicInfo.id === 'hero')
                    await b.use('bonusAction', 'hero', 'skill:again:again', []);
            });
        });
    });
});

/** A creature that joins after the first turns, the way the DM adds one */
const join = (b: Battle, newcomer: BattleParticipant) =>
    b.patch((ps) =>
        applyBakedAuras([...ps, newcomer], new Set([newcomer.basicInfo.id]))
    );

describe('newcomers', () => {
    it.each([-2, 0, 2])('reinforcement with morale %i', async (morale) => {
        await same(`reinforcement ${morale}`, async (b) => {
            b.forcedDie = 1;
            await b.start(field(b, { ally: [aura(1, 'allAllies')] }));
            await b.play(2);
            join(b, b.hero({ id: 'late', morale, initiative: 1 }));
            await b.play(8);
        });
    });

    const summon =
        (hp: number | null): Scenario =>
        async (b) => {
            b.forcedDie = 10;
            await b.start(field(b, { ally: [aura(2, 'allAllies')] }));
            await b.play(1);

            const summoned = await buildInlineSummon({
                req: {
                    ownerId: 'hero',
                    count: 1,
                    inline: { name: 'Imp', size: 'medium', ac: 10, hp },
                },
                owner: b.find('hero'),
                order: b.ctx.participants,
                number: 1,
                opts: {
                    campaignId: 'c1',
                    battleId: 'b1',
                    rules: b.rules,
                },
            });

            join(b, summoned);
            await b.play(8);
        };

    it('a summoned creature under an aura', async () => {
        await same('a summoned creature', summon(5));
    });

    it('an object keeps no number and nothing else differs', async () => {
        const { diffs } = await parity(record, 'an object', summon(null));

        all.push(...diffs);
        expect(new Set(diffs.map((d) => d.field))).toEqual(
            new Set(['step.value'])
        );
        expect(new Set(diffs.map((d) => d.participant)).size).toBe(1);
    });
});

const skills = packFile<PackRow[]>('skills');

const skillOf = (slug: string) =>
    resolveAbilities(
        { type: 'skill', id: slug, name: slug },
        skillAbilities({
            id: slug,
            abilities: skills.find((s) => s.slug === slug)?.abilities,
        })
    );

describe('abilities that answer a morale check', () => {
    // read on either side: the scale side translates them in `Battle.hero`
    it.each(['success', 'empathy', 'retribution'])('%s', async (slug) => {
        for (const morale of [-2, 2])
            for (const die of [1, 10])
                await same(
                    `${slug} ${morale} d10 ${die}`,
                    brawl(
                        {
                            morale,
                            die,
                            hero: skillOf(slug),
                            ally: skillOf(slug),
                        },
                        9
                    )
                );
    });
});

describe('decision 2: the number changes mid-turn, before the first action', () => {
    it('only the module asks for a check, and it is the one allowed difference', async () => {
        const out = await same('mid-turn change', async (b) => {
            await b.start(field(b, { heroFirst: true }));
            await b.turn();

            b.patch((ps) =>
                ps.map((p) =>
                    p.basicInfo.id === 'hero' ? b.withOwn(p, 2, 'heroes') : p
                )
            );
            b.recordLate();
        });

        expect(out.diffs.map((d) => d.cause)).toContain(ALLOWED);
    });
});
