import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const mocks = vi.hoisted(() => ({
    fromCharacter: vi.fn(),
    fromUnit: vi.fn(),
    assertJoinGuards: vi.fn(async () => undefined),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: vi.fn(async () => [{ id: 'h1' }]) },
        unit: { findMany: vi.fn(async () => [{ id: 'u1' }]) },
    },
}));
vi.mock('@/lib/server/battles/mutations/start/start-build-context', () => ({
    buildCampaignContextForStart: vi.fn(async () => ({
        campaignContext: {},
        racesById: {},
    })),
}));
vi.mock('@/lib/server/battles/mutations/start/start-fair-scaling', () => ({
    scaleEnemiesForFairBattle: vi.fn(
        async (_c: string, _s: unknown, built: Array<{ battleData: object }>) =>
            built.map((p) => ({
                ...p,
                battleData: { ...p.battleData, hpMultiplier: 1.5 },
            }))
    ),
}));
vi.mock('@/lib/server/battles/record/participant-sources', () => ({
    assertJoinGuards: mocks.assertJoinGuards,
}));
vi.mock('@/lib/server/battles/participant/from-character', () => ({
    createBattleParticipantFromCharacter: mocks.fromCharacter,
}));
vi.mock('@/lib/utils/battle/participant', () => ({
    createBattleParticipantFromUnit: mocks.fromUnit,
}));

import { ParticipantSide } from '@/lib/constants/battle';
import { buildStartOrder } from '@/lib/server/battles/mutations/start/start-battle-handler';
import { createStartMutation } from '@/lib/server/battles/mutations/start/start-mutation';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';


const pos = (order: Array<{ basicInfo: { id: string }; battleData: { position?: unknown } }>, id: string) =>
    order.find((p) => p.basicInfo.id === id)?.battleData.position;

function mockBuilt(gridSize = 1) {
    mocks.fromCharacter.mockResolvedValue(makeParticipant({ id: 'h1' }));
    mocks.fromUnit.mockImplementation(
        async (_u: unknown, _b: string, _s: unknown, n: number) => {
            const p = makeParticipant({ id: `w${n}`, side: ParticipantSide.ALLY });

            return { ...p, combatStats: { ...p.combatStats, gridSize } };
        }
    );
}

const run = (setup: unknown[], map: unknown) =>
    buildStartOrder('b1', 'c1', setup as never, map as never, DEFAULT_RULES);

describe('buildStartOrder: starts', () => {
    const map = testMap(6, 6);

    it('кладе юнітів за instanceNumber і героя на їхні старти', async () => {
        mockBuilt();

        const { order } = await run(
            [
                { id: 'h1', type: 'character', side: 'ally', starts: [{ x: 0, y: 5 }] },
                {
                    id: 'u1',
                    type: 'unit',
                    side: 'ally',
                    quantity: 2,
                    starts: [{ x: 1, y: 1 }, { x: 2, y: 1 }],
                },
            ],
            map
        );

        expect(pos(order, 'h1')).toEqual({ x: 0, y: 5 });
        expect(pos(order, 'w1')).toEqual({ x: 1, y: 1 });
        expect(pos(order, 'w2')).toEqual({ x: 2, y: 1 });
    });

    it('резервний екземпляр зі стартом лишається в резерві без позиції', async () => {
        mockBuilt();

        const { order, reserve } = await run(
            [
                {
                    id: 'u1',
                    type: 'unit',
                    side: 'ally',
                    quantity: 2,
                    reserved: 1,
                    starts: [{ x: 1, y: 1 }, { x: 2, y: 1 }],
                },
            ],
            map
        );

        expect(pos(order, 'w1')).toEqual({ x: 1, y: 1 });
        expect(reserve.map((p) => p.basicInfo.id)).toEqual(['w2']);
        expect(reserve[0].battleData.position).toBeUndefined();
    });

    it('старт поза межами, у стіні чи дубль -> без позиції, без помилки', async () => {
        mockBuilt();

        const walled = testMap(6, 6, { terrain: { '3:3': { kind: 'wall' } } });

        const { order } = await run(
            [
                {
                    id: 'u1',
                    type: 'unit',
                    side: 'ally',
                    quantity: 4,
                    starts: [{ x: 9, y: 9 }, { x: 3, y: 3 }, { x: 1, y: 1 }, { x: 1, y: 1 }],
                },
            ],
            walled
        );

        expect(pos(order, 'w1')).toBeUndefined();
        expect(pos(order, 'w2')).toBeUndefined();
        expect(pos(order, 'w3')).toEqual({ x: 1, y: 1 });
        expect(pos(order, 'w4')).toBeUndefined();
    });

    it('юніт розміру 2 перевіряється за власним слідом', async () => {
        mockBuilt(2);

        const { order } = await run(
            [
                {
                    id: 'u1',
                    type: 'unit',
                    side: 'ally',
                    quantity: 2,
                    starts: [{ x: 1, y: 1 }, { x: 2, y: 2 }],
                },
            ],
            map
        );

        expect(pos(order, 'w1')).toEqual({ x: 1, y: 1 });
        expect(pos(order, 'w2')).toBeUndefined();
    });

    it('без starts позицій немає', async () => {
        mockBuilt();

        const { order } = await run(
            [{ id: 'u1', type: 'unit', side: 'ally', quantity: 2 }],
            map
        );

        expect(pos(order, 'w1')).toBeUndefined();
    });

    it('лабіринт із placeAll: позиції лабіринту, starts ігноруються', async () => {
        mockBuilt();

        const maze = mazeMap({ placeAll: true }, 8);

        const setup = [
            { id: 'u1', type: 'unit', side: 'ally', quantity: 1, starts: [{ x: 3, y: 3 }] },
        ];

        const { order, reserve } = await run(setup, maze);

        expect(pos(order, 'w1')).toBeUndefined();

        const out = await createStartMutation(async () => ({
            order,
            reserve,
            triggerLogEntries: [],
        }))({
            scene: { id: 'b1', campaignId: 'c1' },
            meta: { setup, map: maze, rules: DEFAULT_RULES },
        } as never);

        expect(out.participants[0].battleData.position).not.toEqual({ x: 3, y: 3 });
        expect(out.participants[0].battleData.position).toBeDefined();
    });

    it('лабіринт без placeAll: starts не застосовуються', async () => {
        mockBuilt();

        const { order } = await run(
            [{ id: 'u1', type: 'unit', side: 'ally', quantity: 1, starts: [{ x: 3, y: 3 }] }],
            mazeMap({}, 8)
        );

        expect(pos(order, 'w1')).toBeUndefined();
    });
});
