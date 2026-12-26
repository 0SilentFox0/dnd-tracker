import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { battleCalls } from './support/battle-calls';
import { battleWorld, worldMap } from './support/battle-world';

import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { CHUNK_CELLS } from '@/lib/utils/battle/map-storage/chunk-key';
import { encodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { TerrainCell } from '@/types/battle/grid';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('./support/query-counter')
);

const SIDE = 60;

/** Every cell below the fighters painted, as a finished library map is */
const painted = (): Record<string, TerrainCell> =>
    Object.fromEntries(
        Array.from({ length: SIDE * 30 }, (_, i) => [
            `${i % SIDE}:${30 + Math.floor(i / SIDE)}`,
            { kind: 'difficult', label: 'Mud', difficult: true } as const,
        ])
    );

const tileLayers = () =>
    Object.fromEntries(
        Array.from({ length: 16 }, (_, i) => [
            `${i % 4}:${Math.floor(i / 4)}`,
            { ground: encodeTileChunk(new Uint16Array(CHUNK_CELLS)) },
        ])
    );

describe.skipIf(!isLocalDevDatabaseEnv())(
    'a battle on a painted 60x60 map of the library',
    () => {
        const world = battleWorld('library-map');

        const { ids } = world;

        const { run, attack, get } = battleCalls(world);

        const mapId = `${ids.campaign}-map`;

        const header = {
            ...worldMap(),
            cols: SIDE,
            rows: SIDE,
            terrain: painted(),
        };

        beforeAll(async () => {
            await world.setup();
            await prisma.battleMap.create({
                data: {
                    id: mapId,
                    campaignId: ids.campaign,
                    name: 'Painted',
                    cols: SIDE,
                    rows: SIDE,
                    header: toInputJson(header),
                    versions: {
                        create: {
                            version: 1,
                            payload: toInputJson({
                                header,
                                chunks: {},
                                tileLayers: tileLayers(),
                            }),
                        },
                    },
                },
            });
        });

        const link = async () => {
            await world.restart();
            await prisma.battleScene.update({
                where: { id: ids.battle },
                data: { mapId, mapVersion: 1, map: toInputJson(header) },
            });
        };

        afterAll(async () => {
            await world.cleanup();
            await prisma.$disconnect();
        });

        it('reads the map again once it was changed', async () => {
            await link();
            await get();
            await prisma.battleScene.update({
                where: { id: ids.battle },
                data: {
                    map: toInputJson({
                        ...header,
                        terrain: {
                            '1:1': { kind: 'difficult', difficult: true },
                        },
                    }),
                },
            });

            const { map } = (await world.current()).meta;

            expect(Object.keys(map?.terrain ?? {})).toEqual(['1:1']);
        });

        // the written budget is 32 KB for an attack (battle.md); the map itself was 180 KB per action before
        it.each<[string, () => Promise<unknown>]>([
            ['attack', attack],
            ['next turn', () => run('next-turn')],
            ['scene', () => get()],
        ])(
            '%s does not carry the map from the database again',
            async (_name, action) => {
                await link();
                await get();

                const { bytes, queries } = await countQueries(action);

                expect(queries.length, 'no statements counted').toBeGreaterThan(
                    0
                );
                expect(bytes / 1024).toBeLessThan(48);
            }
        );
    }
);
