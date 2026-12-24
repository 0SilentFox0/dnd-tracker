import { describe, it, vi } from 'vitest';

import { Arena } from './arena';
import { expectGolden } from './golden';
import { grimRules, packUnit } from './grim-pack';
import { type Edition, heroParticipant } from './heroes';
import { memoryDb } from './memory-db';

import { ParticipantSide } from '@/lib/constants/battle';
import { fakeModule } from '@/lib/test/fake-modules';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/from-unit';
import { unsafeCast } from '@/lib/utils/common/cast';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune';
import type { MapCell } from '@/types/battle-grid';

vi.mock('next/cache', () => ({ unstable_cache: <T>(load: T) => load }));

const db = memoryDb();

fakeModule('@/lib/db', () => ({ prisma: db }));

const { ALLY, ENEMY } = ParticipantSide;

interface Fighter {
    base?: Record<string, number>;
    skills?: Record<string, number>;
    talents?: string[];
    equipped?: Record<string, string>;
    spells?: string[];
    side?: ParticipantSide;
}

async function fighter(edition: Edition, id: string, f: Fighter = {}) {
    const p = await heroParticipant(
        grimRules(edition),
        {
            id,
            name: id,
            race: 'Lowlander',
            characteristics: {
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, ...f.base },
                skillAdvances: f.skills ?? {},
                talents: Object.fromEntries(
                    (f.talents ?? []).map((name) => [name, 1])
                ),
            },
            knownSpells: f.spells ?? [],
            inventory: { equipped: f.equipped ?? {} },
        },
        f.side ?? ALLY
    );

    return { ...p, basicInfo: { ...p.basicInfo, id } };
}

async function unit(
    edition: Edition,
    id: string,
    source: string | ReturnType<typeof packUnit>,
    { side = ENEMY, at }: { side?: ParticipantSide; at?: MapCell } = {}
) {
    const row = typeof source === 'string' ? packUnit(source) : source;

    const p = await createBattleParticipantFromUnit(
        unsafeCast({ ...row, id: row.name }),
        'b1',
        side,
        1,
        {},
        grimRules(edition)
    );

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id },
        battleData: {
            ...p.battleData,
            ...(at && { position: at }),
        },
    };
}

const MAGE: Fighter = {
    base: { int: 55, wp: 50, t: 35 },
    skills: { 'language:magick': 20, 'channelling:magic': 20 },
    talents: ['Steadied Weave'],
    equipped: { weapon: 'cudgel' },
    spells: ['Ember Dart', 'Pyre Lance', 'Ward Shell', 'Spark Flick'],
};

const SWORD: Fighter = {
    base: { ws: 50, s: 40, t: 40 },
    skills: { 'melee:basic': 15, dodge: 10 },
    equipped: { weapon: 'arming-sword', armor: 'chain-hauberk' },
};

const NO_FORTUNE = { base: SWORD.base, skills: SWORD.skills };

const canon = 'canon5e';

const attackId = (arena: Arena, id: string, type = 'melee') =>
    arena
        .of(id)
        .battleData.attacks!.find((a) => a.type === type && a.id !== 'unarmed')!
        .id;

/** The rest of the round: the others do nothing */
const nextRound = async (arena: Arena) => {
    for (const _ of arena.ctx.participants) await arena.endTurn();
};

describe('magic', () => {
    it.each(['canon5e', 'legacy'] as const)(
        'builds up a pool and spends it on a cast (%s)',
        async (edition) => {
            const arena = new Arena(edition, [
                await fighter(edition, 'mage', MAGE),
                await unit(edition, 'brute', 'Scarred Brute'),
            ]);

            const lance = {
                spellId: 'Pyre Lance',
                targetIds: ['brute'],
                castRoll: 34,
            };

            for (const roll of [21, 33, 58]) {
                await arena.act('channel', 'mage', { roll });
                await nextRound(arena);
            }

            await arena.cast('mage', lance);
            await nextRound(arena);
            await arena.cast('mage', lance);

            expectGolden(`channelled-pool-${edition}`, arena.steps);
        }
    );

    it('loses the canon pool to a wound', async () => {
        const arena = new Arena(canon, [
            await fighter(canon, 'mage', MAGE),
            await unit(canon, 'brute', 'Scarred Brute'),
        ]);

        await arena.act('channel', 'mage', { roll: 12 });
        await arena.endTurn();
        await arena.attack('brute', {
            targetId: 'mage',
            attackId: attackId(arena, 'brute'),
            d20Roll: 11,
        });

        expectGolden('channelled-pool-shock', arena.steps);
    });

    it('casts under the malignant influence', async () => {
        const run = async (on: boolean, castRoll: number) => {
            const arena = new Arena(canon, [
                await fighter(canon, 'mage', MAGE),
                await unit(canon, 'brute', 'Scarred Brute'),
            ]);

            if (on) await arena.act('malignant', 'mage', { on: true });

            await arena.cast('mage', {
                spellId: 'Ember Dart',
                targetIds: ['brute'],
                castRoll,
            });

            if (on) await arena.act('malignant', 'mage', { on: false });

            return arena.steps;
        };

        expectGolden('malignant-cast', {
            calmDouble: await run(false, 44),
            malignantDouble: await run(true, 44),
            malignantPlain: await run(true, 38),
            malignantFumble: await run(true, 99),
        });
    });

    it('dispels a held spell over several turns', async () => {
        const run = async (held: boolean) => {
            const arena = new Arena(canon, [
                await fighter(canon, 'mage', { ...MAGE, side: ENEMY }),
                await fighter(canon, 'rival', MAGE),
            ]);

            const { sustain } = ruleSystemOf(arena.ctx.meta.rules).magic;

            const info = vi
                .spyOn(sustain, 'info')
                .mockImplementation((p) =>
                    held && p.basicInfo.id === 'mage'
                        ? { castId: 'cast-1', spellName: 'Ward Shell', cn: 6 }
                        : undefined
                );

            const drop = vi.spyOn(sustain, 'drop');

            await arena.cast('mage', { spellId: 'Ward Shell', castRoll: 1 });
            await arena.endTurn();

            for (const roll of [42, 88, 31, 5]) {
                await arena.act('dispel', 'rival', {
                    targetId: 'mage',
                    mode: 'persistent',
                    roll,
                });
                await nextRound(arena);
            }

            const dropped = drop.mock.calls.map(([, id, reason]) => [id, reason]);

            info.mockRestore();
            drop.mockRestore();

            return { steps: arena.steps, dropped };
        };

        // no spell of this system is held today, so the plain run is a refusal
        expectGolden('persistent-dispel', {
            held: await run(true),
            notHeld: await run(false),
        });
    });

    it('queues corruption for the sheet', async () => {
        const gleam = await db.spell.find({ where: { id: 'Mending Gleam' } });

        await db.spell.create({
            data: {
                ...gleam,
                id: 'Tainted Gleam',
                name: 'Tainted Gleam',
                casting: { magic: { cn: 0, kind: 'arcane', overcast: null } },
                spellEffects: [
                    { kind: 'heal', amount: { spellRoll: 100 } },
                    { kind: 'wfrpCorruption', delta: 2 },
                ],
            },
        });

        const arena = new Arena(canon, [
            await fighter(canon, 'mage', {
                ...MAGE,
                spells: ['Mending Gleam', 'Tainted Gleam'],
            }),
            await fighter(canon, 'friend', NO_FORTUNE),
        ]);

        await arena.act('channel', 'mage', { roll: 11 });
        await nextRound(arena);

        for (const spellId of ['Mending Gleam', 'Tainted Gleam']) {
            await arena.cast('mage', {
                spellId,
                targetIds: ['friend'],
                castRoll: 3,
            });
            await nextRound(arena);
        }

        expectGolden('battle-corruption', arena.steps);
    });
});

describe('actions of the edition', () => {
    it('adds an SL to an aimed shot, on that target only', async () => {
        const run = async (aimedAt: string | null) => {
            const arena = new Arena(canon, [
                await fighter(canon, 'archer', {
                    base: { bs: 45 },
                    skills: { 'ranged:bow': 10 },
                    equipped: { range_weapon: 'longbow' },
                }),
                await unit(canon, 'brute', 'Scarred Brute', {
                    at: { x: 6, y: 0 },
                }),
                await unit(canon, 'raider', 'Scrap Raider', {
                    at: { x: 8, y: 0 },
                }),
            ]);

            if (aimedAt)
                await arena.act('aim', 'archer', { targetId: aimedAt });
            else await arena.endTurn();

            for (let i = 0; i < (aimedAt ? 3 : 2); i++) await arena.endTurn();

            await arena.attack('archer', {
                targetId: 'brute',
                attackId: attackId(arena, 'archer', 'ranged'),
                d20Roll: 32,
            });

            return arena.steps;
        };

        expectGolden('aim', {
            aimed: await run('brute'),
            aimedElsewhere: await run('raider'),
            plain: await run(null),
        });
    });

    it('grapples, tightens, wounds and breaks free', async () => {
        const arena = new Arena(canon, [
            await fighter(canon, 'wrestler', {
                base: { ws: 60, s: 60, t: 40 },
                skills: { 'melee:brawling': 20 },
            }),
            await unit(canon, 'brute', 'Scarred Brute'),
        ]);

        await arena.attack('wrestler', {
            targetId: 'brute',
            attackId: 'unarmed',
            d20Roll: 14,
            system: FORTUNE_INPUT.write({
                kind: 'none',
                mods: { grapple: true },
            }),
        });
        await arena.act('grapple', 'wrestler', { choice: 'free', roll: 50 });
        await arena.endTurn();
        await arena.act('grapple', 'brute', { choice: 'free', roll: 88 });
        await arena.endTurn();

        for (const choice of ['entangle', 'damage']) {
            await arena.act('grapple', 'wrestler', { choice, roll: 7 });
            await nextRound(arena);
        }

        await arena.endTurn();
        await arena.act('grapple', 'brute', { choice: 'free', roll: 1 });

        expectGolden('grapple', arena.steps);
    });

    it('leaves a melee by disengaging or fleeing', async () => {
        const run = async (
            leave: (arena: Arena) => Promise<void>,
            { drilled, strike }: { drilled?: true; strike?: number } = {}
        ) => {
            const pair = drilled
                ? { ...SWORD, talents: ['Formation Drill'] }
                : SWORD;

            const arena = new Arena(canon, [
                await fighter(canon, 'mate', pair),
                await fighter(canon, 'sword', pair),
                await unit(canon, 'brute', 'Scarred Brute', {
                    at: { x: 1, y: 1 },
                }),
            ]);

            const swing = (id: string, targetId: string, d20Roll: number) =>
                arena.attack(id, {
                    targetId,
                    attackId: attackId(arena, id),
                    d20Roll,
                });

            if (drilled) await swing('mate', 'brute', 97);

            await arena.endTurn();
            await leave(arena);
            await swing('sword', 'brute', 97);
            await arena.endTurn();

            if (strike) await swing('brute', 'sword', strike);

            await arena.endTurn();
            await arena.endTurn();
            await leave(arena);
            await nextRound(arena);

            return arena.steps;
        };

        const disengage = (roll: number) => (arena: Arena) =>
            arena.act('disengage', 'sword', { roll });

        expectGolden('leave-melee', {
            escaped: await run(disengage(2)),
            caught: await run(disengage(95)),
            withMomentum: await run(disengage(95), { strike: 96 }),
            drilled: await run(disengage(95), { drilled: true }),
            fled: await run((arena) => arena.act('flee', 'sword')),
        });
    });

    it('refuses the canon actions under legacy', async () => {
        const arena = new Arena('legacy', [
            await fighter('legacy', 'sword', SWORD),
            await unit('legacy', 'brute', 'Scarred Brute'),
        ]);

        const targetId = 'brute';

        for (const [name, body] of Object.entries({
            disengage: { roll: 2 },
            flee: {},
            aim: { targetId },
            grapple: { choice: 'free', roll: 2 },
            passion: { mode: 'release' },
            frenzy: { roll: 2 },
            dispel: { targetId, mode: 'persistent', roll: 2 },
            'talent-action': { targetId, talent: 'distract', roll: 2 },
        }))
            await arena.act(name, 'sword', body);

        expectGolden('canon-only', arena.steps);
    });

    it('distracts and slips inside the guard by talent', async () => {
        const arena = new Arena(canon, [
            await fighter(canon, 'trickster', {
                base: { ws: 50, ag: 50 },
                skills: { athletics: 20, 'melee:basic': 15 },
                talents: ['Diversion', 'Short-Blade Trick'],
                equipped: { weapon: 'long-knife' },
            }),
            await unit(canon, 'brute', 'Scarred Brute'),
        ]);

        const act = (talent: string, roll: number) =>
            arena.act('talent-action', 'trickster', {
                targetId: 'brute',
                talent,
                roll,
            });

        await act('distract', 6);
        await act('distract', 6);
        await act('inFighter', 8);
        await arena.endTurn();
        await arena.attack('brute', {
            targetId: 'trickster',
            attackId: attackId(arena, 'brute'),
            d20Roll: 31,
        });
        await arena.endTurn();
        await act('distract', 97);
        await act('inFighter', 98);
        await arena.attack('trickster', {
            targetId: 'brute',
            attackId: attackId(arena, 'trickster'),
            d20Roll: 21,
        });

        expectGolden('talent-actions', arena.steps);
    });
});

describe('passions', () => {
    it.each(['hatred', 'animosity'] as const)(
        'compels by %s until it is vented or waived',
        async (passion) => {
            const zealot = {
                ...packUnit('Hold Delver'),
                abilities: [
                    {
                        id: passion,
                        name: passion,
                        trigger: { event: 'passive' },
                        effects: [
                            { kind: 'wfrpPassion', passion, group: 'Raiders' },
                        ],
                    },
                ],
            };

            const run = async (mode: 'vent' | 'release', seed: number) => {
                const arena = new Arena(
                    canon,
                    [
                        await unit(canon, 'zealot', zealot),
                        await unit(canon, 'foe', 'Scarred Brute', {
                            side: ALLY,
                        }),
                    ],
                    seed
                );

                await arena.meet();
                await arena.act('passion', 'zealot', { mode });
                await arena.act('passion', 'zealot', { mode });

                for (let i = 0; i < 3; i++) await nextRound(arena);

                return arena.steps;
            };

            expectGolden(`passion-${passion}`, {
                vented: await run('vent', 3),
                released: await run('release', 3),
                keptInCheck: await run('release', 8),
            });
        }
    );

    it('frenzies by talent and calms down', async () => {
        const arena = new Arena(canon, [
            await fighter(canon, 'zealot', {
                ...SWORD,
                base: { ...SWORD.base, wp: 50 },
                talents: ['Blood Fury'],
            }),
            await unit(canon, 'brute', 'Scarred Brute'),
        ]);

        await arena.act('frenzy', 'zealot', { roll: 88 });
        await arena.act('frenzy', 'zealot', { roll: 12 });
        await nextRound(arena);
        await arena.act('frenzy', 'zealot', { roll: 12 });
        await arena.attack('zealot', {
            targetId: 'brute',
            attackId: attackId(arena, 'zealot'),
            d20Roll: 23,
        });
        await nextRound(arena);

        expectGolden('frenzy', arena.steps);
    });
});
