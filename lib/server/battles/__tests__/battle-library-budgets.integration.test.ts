import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { battleCalls } from './support/battle-calls';
import type { LibraryKind } from './support/battle-library';
import { battleWorld } from './support/battle-world';

import { prisma } from '@/lib/db';
import { invalidateCampaignLayer } from '@/lib/db/content-layer';
import { loadSummonPool } from '@/lib/server/battles/summon-pool';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import type { PoolRequest } from '@/lib/utils/battle/summon/ability-summons';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('./support/query-counter')
);

type Case = [name: string, statements: number, kb: number];

// measured on 2026-12-25; a whole library is some 750 KB
const MEASURED: Case[] = [
    ['attack', 17, 32],
    ['spell', 17, 31],
    ['transform', 18, 33],
    ['summon', 21, 37],
    ['next turn', 14, 25],
];

describe.skipIf(!isLocalDevDatabaseEnv())(
    'a battle in a campaign with a library of 400 spells and 200 units',
    () => {
        afterAll(() => prisma.$disconnect());

        describe.each<LibraryKind>(['plain', 'layered'])('%s', (kind) => {
            const world = battleWorld(`library-${kind}`, kind);

            const { ids } = world;

            const { run, attack, spell, get } = battleCalls(world);

            const actions: Record<string, () => Promise<unknown>> = {
                attack,
                spell: () => spell(),
                transform: () =>
                    spell({
                        spellId: ids.transformSpell,
                        pickedId: `${ids.campaign}-unit-1`,
                    }),
                summon: () => spell({ spellId: ids.summonSpell }),
                'next turn': () => run('next-turn'),
            };

            beforeAll(world.setup);
            beforeEach(world.restart);
            afterAll(world.cleanup);

            it.each(MEASURED)(
                '%s: %i statements, %i KB, on a cold instance too',
                async (name, statements, kb) => {
                    await get();

                    for (const cold of [false, true]) {
                        if (cold) {
                            await world.restart();
                            await get();
                            invalidateCampaignLayer();
                        }

                        const { queries, bytes } = await countQueries(
                            actions[name]
                        );

                        expect(
                            queries.length,
                            'no statements counted'
                        ).toBeGreaterThan(0);
                        expect(
                            queries.length,
                            queries.join('\n')
                        ).toBeLessThanOrEqual(statements);
                        expect(bytes / 1024).toBeLessThan(kb * 1.5);
                    }
                }
            );

            it('the summon pool holds only who may be picked', async () => {
                const unit = (n: number) => `${ids.campaign}-unit-${n}`;

                const pick = async (request: Partial<PoolRequest>) => {
                    const { units, races } = await loadSummonPool(
                        ids.campaign,
                        {
                            unitIds: [],
                            groups: [],
                            withRaces: true,
                            ...request,
                        }
                    );

                    return {
                        units: units.map((u) => u.id).sort(),
                        races: races.map((r) => r.name).sort(),
                    };
                };

                expect(
                    await pick({ groups: [{ group: ' race 3', tier: 4 }] })
                ).toEqual({
                    units: [unit(143), unit(3), unit(73)],
                    races: ['Race 3'],
                });
                expect(
                    await pick({
                        unitIds: [unit(1), unit(2)],
                        withRaces: false,
                    })
                ).toEqual({ units: [unit(1), unit(2)], races: [] });
                expect(
                    await pick({ groups: [{ group: 'nobody', tier: 4 }] })
                ).toEqual({ units: [], races: [] });
            });
        });
    }
);
