import { describe, it, vi } from 'vitest';

import { Arena } from './arena';
import { attackId, fighter, MAGE, nextRound, NO_FORTUNE, unit } from './fighters';
import { expectGolden } from './golden';
import { memoryDb } from './memory-db';

import { ParticipantSide } from '@/lib/constants/battle';
import { fakeModule } from '@/lib/test/fake-modules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

vi.mock('next/cache', () => ({ unstable_cache: <T>(load: T) => load }));

const db = memoryDb();

fakeModule('@/lib/db', () => ({ prisma: db }));

const { ENEMY } = ParticipantSide;

const canon = 'canon5e';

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
