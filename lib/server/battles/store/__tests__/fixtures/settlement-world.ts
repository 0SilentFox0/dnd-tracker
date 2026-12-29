import { Prisma } from '@prisma/client';

import {
    BattleStatus,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type {
    BattleDb,
    BattleMutationOutcome,
    LoadedBattle,
} from '@/lib/utils/battle/store/types';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { SpecialItem } from '@/types/characters/inventory';

type Character = { id: string; experience: number; resources: unknown };

type Inventory = {
    characterId: string;
    items: SpecialItem[];
    gold: number;
    silver: number;
    copper: number;
};

type LogRow = { characterId: string; kind: string } & Record<string, unknown>;

export const stack = (id: string, quantity: number): SpecialItem => ({
    id,
    name: id,
    description: `about ${id}`,
    quantity,
    consumable: true,
    artifactId: `art-${id}`,
});

/** Keeps what saveBattle writes, so a chain of completions and rollbacks can be compared by its totals. */
export function settlementWorld(
    over: {
        hero?: Partial<Inventory>;
        experience?: number;
        resources?: Record<string, unknown>;
    } = {}
) {
    const state = {
        characters: [
            {
                id: 'ch',
                experience: over.experience ?? 100,
                resources: over.resources ?? {},
            },
        ] as Character[],
        inventories: [
            {
                characterId: 'ch',
                items: [stack('elixir', 1), stack('potion', 3), stack('gem', 2)],
                gold: 10,
                silver: 2,
                copper: 0,
                ...over.hero,
            },
        ] as Inventory[],
        inventoryLog: [] as LogRow[],
        characterLog: [] as LogRow[],
        settlement: null as unknown,
        settlementReads: 0,
    };

    const nothing = async () => ({ count: 0 });

    const character = (id: string) => {
        const row = state.characters.find((c) => c.id === id);

        if (!row) throw new Error(`no character ${id}`);

        return row;
    };

    const tx = {
        battleScene: {
            updateMany: async ({ data }: { data: { settlement?: unknown } }) => {
                if ('settlement' in data)
                    state.settlement =
                        data.settlement === Prisma.DbNull
                            ? null
                            : structuredClone(data.settlement);

                return { count: 1 };
            },
            findUnique: async () => {
                state.settlementReads += 1;

                return { settlement: state.settlement };
            },
        },
        battleParticipant: { createMany: nothing, deleteMany: nothing },
        battleEvent: {
            createMany: nothing,
            updateMany: nothing,
            deleteMany: nothing,
        },
        battleSnapshot: { deleteMany: nothing },
        campaign: { findUnique: async () => ({ dmUserId: 'dm' }) },
        character: {
            findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
                state.characters.filter((c) => where.id.in.includes(c.id)),
            update: async (a: {
                where: { id: string };
                data: Partial<Character>;
            }) => Object.assign(character(a.where.id), a.data),
            updateMany: async (a: {
                where: { id: { in: string[] } };
                data: { experience: { increment: number } };
            }) => {
                for (const id of a.where.id.in)
                    character(id).experience += a.data.experience.increment;
            },
        },
        characterLog: {
            createMany: async ({ data }: { data: LogRow[] }) =>
                state.characterLog.push(...data),
            findMany: async ({
                where,
            }: {
                where: { kind: string; data: { equals: string } };
            }) =>
                state.characterLog.filter(
                    (l) =>
                        l.kind === where.kind &&
                        (l.data as { battleId: string }).battleId ===
                            where.data.equals
                ),
        },
        characterInventory: {
            findMany: async ({
                where,
            }: {
                where: { characterId: { in: string[] } };
            }) =>
                structuredClone(
                    state.inventories.filter((i) =>
                        where.characterId.in.includes(i.characterId)
                    )
                ),
            update: async (a: {
                where: { characterId: string };
                data: Partial<Inventory>;
            }) => {
                const row = state.inventories.find(
                    (i) => i.characterId === a.where.characterId
                );

                if (!row) throw new Error('no inventory');

                Object.assign(row, structuredClone(a.data));
            },
        },
        inventoryLog: {
            createMany: async ({ data }: { data: LogRow[] }) =>
                state.inventoryLog.push(...data),
        },
        $executeRaw: async () => 0,
        $queryRaw: async (sql: TemplateStringsArray, ids: Prisma.Sql) =>
            // the stored payment of the campaign: the system's own
            sql[0].includes('FROM campaigns')
                ? []
                : state.characters
                      .filter((c) => ids.values.includes(c.id))
                      .map((c) => ({ ...c, characteristics: null })),
    };

    const db = {
        $transaction: (fn: (t: typeof tx) => Promise<void>) => fn(tx),
    } as unknown as BattleDb;

    return { db, state };
}

export type SettlementWorld = ReturnType<typeof settlementWorld>;

export function ogre(): BattleParticipant {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id: 'ogre',
            sourceId: 'u-ogre',
            sourceType: 'unit',
            side: ParticipantSide.ENEMY,
            xp: 450,
        },
        combatStats: {
            ...p.combatStats,
            currentHp: 0,
            status: CombatStatus.DEAD,
        },
    };
}

const loaded = (
    status: BattleStatus,
    participants: BattleParticipant[],
    rules: Ruleset
): LoadedBattle => ({
    scene: {
        id: 'b1',
        campaignId: 'c1',
        status,
        round: 3,
        turnIndex: 0,
        version: 1,
        eventSeq: 5,
        pendingChoice: null,
        startedAt: null,
        completedAt: null,
    },
    meta: {
        name: 'Fight',
        description: null,
        setup: [],
        friendlyFire: false,
        critChoiceByDm: false,
        rules,
        map: null,
        createdAt: new Date(),
    },
    participants,
    pending: [],
    isDM: true,
});

/** One save of a battle that stood at `from` */
export const saveFrom = (
    { db }: SettlementWorld,
    s: {
        from: BattleStatus;
        rules: Ruleset;
        participants: BattleParticipant[];
        outcome: Partial<BattleMutationOutcome>;
    }
) =>
    saveBattle(db, loaded(s.from, s.participants, s.rules), {
        participants: s.participants,
        pending: [],
        events: [],
        ...s.outcome,
    });

export const completion = (
    battleResult: 'victory' | 'defeat'
): Partial<BattleMutationOutcome> => ({
    scene: { status: BattleStatus.COMPLETED, completedAt: new Date() },
    events: [
        {
            type: 'end_turn',
            round: 3,
            resultText: 'end',
            details: { actionDetails: { battleResult } },
        },
    ],
});

export const rolledBack: Partial<BattleMutationOutcome> = {
    scene: { status: BattleStatus.ACTIVE, completedAt: null },
    history: { cancelFromSeq: 5 },
};

export const wasReset: Partial<BattleMutationOutcome> = {
    scene: { status: BattleStatus.PREPARED, completedAt: null },
    history: { clear: true },
};
