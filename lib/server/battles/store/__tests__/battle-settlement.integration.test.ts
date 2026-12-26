/** Writes to the DB: local Docker DB only (pnpm db:local); skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import {
    BattleStatus,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { defaultPipelineDeps } from '@/lib/server/battles/pipeline-deps';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { loadBattle } from '@/lib/server/battles/store/load-battle';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { toInputJson } from '@/lib/utils/common/records/json';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const ids = {
    dm: 'settle-dm',
    campaign: 'settle-campaign',
    battle: 'settle-battle',
    hero: 'settle-hero',
    foreignCampaign: 'settle-foreign-campaign',
    foreignHero: 'settle-foreign-hero',
};

const campaignIds = [ids.campaign, ids.foreignCampaign];

const params = { id: ids.campaign, battleId: ids.battle };

const RULES = {
    ...DEFAULT_RULES,
    outOfCombat: {
        ...DEFAULT_RULES.outOfCombat,
        persistResources: true,
        xp: true,
    },
    encounters: { ...DEFAULT_RULES.encounters, autoXp: true },
};

const base = createMockParticipant();

const used = (battle: number) => ({ battle, round: 0, turn: 0 });

const hero = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'hero',
        battleId: ids.battle,
        sourceId: ids.hero,
        sourceType: 'character',
        side: ParticipantSide.ALLY,
        controlledBy: 'dm',
    },
    battleData: {
        ...base.battleData,
        pools: {
            'pool:consumable:potion': { label: 'Potion', max: 3, rest: null },
            'pool:consumable:elixir': { label: 'Elixir', max: 1, rest: null },
        },
        abilityUsage: {
            'pool:consumable:potion': used(1),
            'pool:consumable:elixir': used(1),
        },
        ingredientStock: {
            items: [
                { id: 'gem', key: 'gem', name: 'Gem', worthGp: 5, qty: 2, used: 2 },
            ],
            purseCp: 1020,
            usedCp: 150,
        },
    },
});

const ogre = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'ogre',
        battleId: ids.battle,
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
        xp: 450,
    },
    combatStats: {
        ...base.combatStats,
        currentHp: 0,
        status: CombatStatus.DEAD,
    },
});

// keeps the battle open: without a living enemy the pipeline completes it by itself
const goblin = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'goblin',
        battleId: ids.battle,
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
});

const deps: PipelineDeps = {
    ...defaultPipelineDeps,
    getUserId: async () => ids.dm,
    rateLimit: async () => ({
        allowed: true,
        count: 1,
        limit: 30,
        retryAfterSeconds: 10,
    }),
    publish: vi.fn(),
    onLeftActive: vi.fn(),
    planAudio: vi.fn(),
    afterResponse: vi.fn(),
    logLocale: async () => 'en',
};

async function run(operation: string, body: Record<string, unknown> = {}) {
    const res = await runBattleMutation(
        new Request('http://x/api', {
            method: 'POST',
            body: JSON.stringify(body),
        }),
        { params, operation },
        deps
    );

    const reply = await res.json();

    expect(reply).toMatchObject({ delta: expect.anything() });
    expect(res.status).toBe(200);
    expect(JSON.stringify(reply)).not.toContain('settlement');
}

const rollbackLast = async () => {
    const { eventSeq } = await prisma.battleScene.findUniqueOrThrow({
        where: { id: ids.battle },
        select: { eventSeq: true },
    });

    await run('rollback', { actionIndex: eventSeq });
};

const heroRow = (id: string) => ({
    id,
    name: 'Hero',
    type: 'player',
    class: 'fighter',
    race: 'human',
    controlledBy: ids.dm,
    experience: 100,
    inventory: {
        create: {
            gold: 10,
            silver: 2,
            items: [
                {
                    id: 'elixir',
                    name: 'Elixir',
                    quantity: 1,
                    consumable: true,
                    artifactId: 'a1',
                },
                {
                    id: 'potion',
                    name: 'Potion',
                    quantity: 3,
                    consumable: true,
                    artifactId: 'a2',
                },
                {
                    id: 'gem',
                    name: 'Gem',
                    quantity: 2,
                    consumable: false,
                    ingredient: 'gem',
                    worthGp: 5,
                },
            ],
        },
    },
});

async function sheet(id = ids.hero) {
    const row = await prisma.character.findUniqueOrThrow({
        where: { id },
        select: {
            experience: true,
            resources: true,
            inventory: {
                select: { items: true, gold: true, silver: true, copper: true },
            },
        },
    });

    return row;
}

const scene = () =>
    prisma.battleScene.findUniqueOrThrow({
        where: { id: ids.battle },
        select: { status: true, settlement: true },
    });

const createForeignHero = () =>
    prisma.campaign.create({
        data: {
            id: ids.foreignCampaign,
            name: 'Foreign',
            inviteCode: 'settle-foreign-code',
            dmUserId: ids.dm,
            characters: { create: heroRow(ids.foreignHero) },
        },
    });

async function cleanup() {
    await prisma.campaign.deleteMany({ where: { id: { in: campaignIds } } });
    await prisma.user.deleteMany({ where: { id: ids.dm } });
}

describe.skipIf(!isLocalDevDatabaseEnv())('battle settlement (local DB)', () => {
    beforeAll(async () => {
        await cleanup();
        await prisma.user.create({
            data: { id: ids.dm, email: 'settle-dm@x.test', displayName: 'DM' },
        });
    });

    beforeEach(async () => {
        await prisma.campaign.deleteMany({
            where: { id: { in: campaignIds } },
        });
        await prisma.campaign.create({
            data: {
                id: ids.campaign,
                name: 'Settle',
                inviteCode: 'settle-code',
                dmUserId: ids.dm,
                rules: toInputJson(RULES),
                members: { create: [{ userId: ids.dm, role: 'dm' }] },
                battles: {
                    create: {
                        id: ids.battle,
                        name: 'Fight',
                        status: BattleStatus.ACTIVE,
                        rules: toInputJson(RULES),
                    },
                },
                characters: { create: heroRow(ids.hero) },
            },
        });

        const battle = await loadBattle(prisma, {
            battleId: ids.battle,
            campaignId: ids.campaign,
            userId: ids.dm,
        });

        if (!battle) throw new Error('battle not found');

        await saveBattle(prisma, battle, {
            participants: [hero, ogre, goblin],
            pending: [],
            events: [],
        });
    });

    afterAll(async () => {
        await cleanup();
        await prisma.$disconnect();
    });

    it('complete, roll back, complete again changes items, coins and XP once', async () => {
        const before = await sheet();

        await run('complete', { result: 'victory' });

        const once = await sheet();

        expect(once).toMatchObject({
            experience: 550,
            inventory: {
                gold: 8,
                silver: 7,
                copper: 0,
                items: [{ id: 'potion', quantity: 2 }],
            },
        });
        expect((await scene()).settlement).toMatchObject({
            [ids.hero]: { xp: 450, coins: { gp: 2, sp: -5, cp: 0 } },
        });

        await rollbackLast();

        expect(await sheet()).toEqual(before);
        expect(await scene()).toEqual({
            status: BattleStatus.ACTIVE,
            settlement: null,
        });

        await run('complete', { result: 'victory' });

        expect(await sheet()).toEqual(once);

        const [items, results] = await Promise.all([
            prisma.inventoryLog.findMany({
                where: { characterId: ids.hero },
                select: { kind: true },
            }),
            prisma.characterLog.count({
                where: { characterId: ids.hero, kind: 'battle_result' },
            }),
        ]);

        expect(items.filter((l) => l.kind === 'item_use')).toHaveLength(6);
        expect(items.filter((l) => l.kind === 'item_return')).toHaveLength(3);
        expect(results).toBe(1);
    });

    it('a reset of a completed battle keeps the results and clears the ledger', async () => {
        await run('complete', { result: 'victory' });

        const once = await sheet();

        await run('reset');

        expect(await sheet()).toEqual(once);
        expect(await scene()).toEqual({
            status: BattleStatus.PREPARED,
            settlement: null,
        });
    });

    it('a battle completed before the ledger existed returns nothing', async () => {
        await run('complete', { result: 'victory' });
        await prisma.$executeRaw`UPDATE battle_scenes SET settlement = NULL WHERE id = ${ids.battle}`;

        const once = await sheet();

        await rollbackLast();

        expect(await sheet()).toEqual(once);
        expect((await scene()).status).toBe(BattleStatus.ACTIVE);
    });

    it('a fighter whose hero belongs to another campaign leaves its sheet, inventory and logs alone', async () => {
        await createForeignHero();

        const battle = await loadBattle(prisma, {
            battleId: ids.battle,
            campaignId: ids.campaign,
            userId: ids.dm,
        });

        if (!battle) throw new Error('battle not found');

        const before = await sheet(ids.foreignHero);

        const wounded = {
            ...hero,
            combatStats: { ...hero.combatStats, currentHp: 5 },
        };

        const stranger = {
            ...wounded,
            basicInfo: {
                ...hero.basicInfo,
                id: 'stranger',
                sourceId: ids.foreignHero,
            },
        };

        await saveBattle(prisma, battle, {
            participants: [wounded, stranger, ogre, goblin],
            pending: [],
            events: [],
        });

        await run('complete', { result: 'victory' });

        const own = await sheet();

        expect(own.resources).toMatchObject({ hp: 5 });
        expect(own.inventory).not.toEqual(before.inventory);
        expect(await sheet(ids.foreignHero)).toEqual(before);
        expect((await scene()).settlement).not.toHaveProperty([
            ids.foreignHero,
        ]);

        const where = { characterId: ids.foreignHero };

        expect(await prisma.characterLog.count({ where })).toBe(0);
        expect(await prisma.inventoryLog.count({ where })).toBe(0);
    });

    it('a rollback returns nothing to a hero of another campaign named in the settlement', async () => {
        await createForeignHero();

        const own = await sheet();

        const foreign = await sheet(ids.foreignHero);

        await run('complete', { result: 'victory' });

        const { settlement } = await scene();

        const { [ids.hero]: entry } = settlement as Prisma.JsonObject;

        expect(entry).toMatchObject({
            xp: expect.any(Number),
            items: expect.any(Array),
            coins: expect.anything(),
        });

        await prisma.battleScene.update({
            where: { id: ids.battle },
            data: {
                settlement: {
                    [ids.hero]: entry,
                    [ids.foreignHero]: entry,
                } as Prisma.InputJsonObject,
            },
        });

        await rollbackLast();

        expect((await sheet()).inventory).toEqual(own.inventory);
        expect(await sheet(ids.foreignHero)).toEqual(foreign);

        const where = { characterId: ids.foreignHero };

        expect(await prisma.characterLog.count({ where })).toBe(0);
        expect(await prisma.inventoryLog.count({ where })).toBe(0);
    });
});
