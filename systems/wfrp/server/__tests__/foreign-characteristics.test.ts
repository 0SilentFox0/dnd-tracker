import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';

const h = vi.hoisted(() => {
    const state = { row: {} as Record<string, unknown> };

    return {
        state,
        character: {
            findMany: vi.fn(async () => [state.row]),
            findUnique: vi.fn(async () => state.row),
            count: vi.fn(async () => 1),
            update: vi.fn(async ({ data }: { data: Record<string, unknown> }) =>
                Object.assign(state.row, data)
            ),
        },
        characterInventory: {
            upsert: vi.fn(async () => ({
                equipped: {},
                backpack: [],
                items: [],
                stash: [],
                attuned: [],
                gold: 5,
                silver: 5,
                copper: 5,
            })),
            update: vi.fn(),
        },
        characterLog: { createMany: vi.fn() },
        inventoryLog: { createMany: vi.fn(async () => ({ count: 1 })) },
        battleParticipant: { findFirst: vi.fn(async () => null) },
        career: { findFirst: vi.fn(), findMany: vi.fn() },
        feat: {
            findFirst: vi.fn(async () => null),
            findMany: vi.fn(async () => []),
            count: vi.fn(async () => 0),
        },
        race: { findFirst: vi.fn(async () => null) },
        $queryRaw: vi.fn(async () => [{ ...state.row }]),
        $executeRaw: vi.fn(async () => 0),
    };
});

vi.mock('@/lib/db', () => ({
    prisma: {
        ...h,
        $transaction: (fn: (db: typeof h) => Promise<unknown>) => fn(h),
    },
}));
vi.mock('@/lib/server/characters/operations/list-baked-stats', () => ({
    bakedStatsFor: async () => new Map(),
}));
vi.mock('@/lib/server/notifications/notify', () => ({
    notifyCharacterOwners: vi.fn(),
}));

import type { CharacterGate } from '@/lib/server/systems/kit';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { settlePending } from '@/systems/wfrp/server/pending-handler';
import {
    advanceCharacter,
    undoAdvance,
} from '@/systems/wfrpcareers/server/advance-handler';
import {
    advanceCareer,
    revertCareer,
    setCareer,
    tickTrapping,
} from '@/systems/wfrpcareers/server/career-handler';
import {
    grantCorruption,
    undoCorruption,
} from '@/systems/wfrpcorruption/server/handler';
import {
    passPeriod,
    setDowntime,
    undoPeriod,
} from '@/systems/wfrpdowntime/server/handler';

const FOREIGN = {
    zzz: { marks: ['a', 'b'] },
    wfrpmodule: { stage: 2 },
};

const tier = (name: string) => ({
    name,
    status: 'Brass 3',
    characteristics: ['ws'],
    skills: ['charm'],
    talents: [],
    trappings: ['Rope'],
});

const CAREER = {
    id: 'career-1',
    campaignId: 'camp',
    name: 'Sellsword',
    class: 'Warrior',
    tiers: ['T1', 'T2', 'T3', 'T4'].map(tier),
};

const access = {
    userId: 'dm',
    isDM: true,
    campaign: { id: 'camp', rules: WFRP_RULES },
} as unknown as CharacterGate['access'];

const gate = {
    access,
    character: {
        id: 'hero',
        campaignId: 'camp',
        controlledBy: 'owner',
        status: 'active',
        race: null,
    },
} as unknown as CharacterGate;

const store = (
    characteristics: Partial<Characteristics> = {},
    resources: Record<string, unknown> = {}
) => {
    h.state.row = {
        id: 'hero',
        campaignId: 'camp',
        status: 'active',
        controlledBy: 'owner',
        level: 1,
        constitution: 10,
        archetype: null,
        experience: 2000,
        resources,
        characteristics: {
            ...DEFAULT_CHARACTERISTICS,
            skillAdvances: { charm: 5 },
            ...characteristics,
            ...FOREIGN,
        },
    };
};

const career = { careerId: 'career-1', tier: 1 as const, ticks: [] };

const saved = () => h.state.row.characteristics as Record<string, unknown>;

const WRITERS: [
    string,
    () => Promise<unknown>,
    Partial<Characteristics>?,
    Record<string, unknown>?,
][] = [
    ['setCareer', () => setCareer(gate, { careerId: 'career-1' })],
    ['advanceCareer', () => advanceCareer(gate, { force: true }), { career }],
    [
        'revertCareer',
        () => revertCareer(gate),
        { career: { ...career, lastChange: { cost: 0, ledgerTop: null } } },
    ],
    ['tickTrapping', () => tickTrapping(gate, { name: 'Rope' }), { career }],
    [
        'advanceCharacter',
        () => advanceCharacter(gate, { kind: 'characteristic', key: 'ws' }),
    ],
    [
        'undoAdvance',
        async () => {
            await advanceCharacter(gate, { kind: 'characteristic', key: 'ws' });
            await undoAdvance(gate);
        },
    ],
    [
        'grantCorruption and undoCorruption',
        async () => {
            const { corruption } = await grantCorruption(gate, {
                points: 1,
                reason: 'codex',
            });

            expect(saved()).toMatchObject(FOREIGN);
            await undoCorruption(gate, { grantId: corruption.last?.id ?? '' });
        },
    ],
    [
        'settlePending',
        () => settlePending(gate),
        {},
        { wfrpPending: { ailments: [{ kind: 'festering', op: 'inflict' }] } },
    ],
    [
        'setDowntime',
        () =>
            setDowntime(gate, {
                endeavour: { kind: 'earn', params: { skill: 'charm' } },
            }),
    ],
    [
        'passPeriod and undoPeriod',
        async () => {
            const { periodId } = await passPeriod(access, {
                characterIds: ['hero'],
                days: 3,
            });

            expect(saved()).toMatchObject(FOREIGN);
            await undoPeriod(access, { characterIds: ['hero'], periodId });
        },
        { downtime: { ailments: [] } },
    ],
];

beforeEach(() => {
    vi.clearAllMocks();
    h.career.findFirst.mockResolvedValue(CAREER);
    h.career.findMany.mockResolvedValue([CAREER]);
});

describe('writes of a hero keep the characteristics keys the base does not know', () => {
    it.each(WRITERS)('%s', async (_name, write, characteristics, resources) => {
        store(characteristics, resources);

        await write();

        expect(h.character.update).toHaveBeenCalled();
        expect(saved()).toMatchObject(FOREIGN);
    });
});
