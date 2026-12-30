/** Writes to the DB: local Docker DB only (pnpm db:local); skipped on any other host. */
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { defaultPipelineDeps } from '@/lib/server/battles/pipeline-deps';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { loadBattle } from '@/lib/server/battles/store/load-battle';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { outsideWriteScope } from '@/lib/server/content/write-context';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { loadRecentEvents } from '@/lib/utils/battle/store/history';
import type { ClientBattleDelta } from '@/types/api';

const ids = {
    player: 'parallel-player',
    dm: 'parallel-dm',
    campaign: 'parallel-campaign',
    battle: 'parallel-battle',
};

const params = { id: ids.campaign, battleId: ids.battle };

const GOBLIN_HP = 60;

const base = createMockParticipant();

const ATTACKS_LEFT = 2;

// two attacks left in the pool: the player and the DM may both strike as the hero in one turn
const hero = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'hero',
        name: 'hero',
        battleId: ids.battle,
        controlledBy: ids.player,
    },
    actionFlags: { ...base.actionFlags, hasUsedAction: true },
    battleData: {
        ...base.battleData,
        attacksLeft: ATTACKS_LEFT,
        attacks: [
            {
                id: 'sword',
                name: 'Sword',
                type: AttackType.MELEE,
                attackBonus: 5,
                damageDice: '1d8',
                damageType: 'slashing',
            },
        ],
    },
});

const goblin = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'gob',
        name: 'gob',
        battleId: ids.battle,
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
    combatStats: {
        ...base.combatStats,
        maxHp: GOBLIN_HP,
        currentHp: GOBLIN_HP,
    },
});

/** Production wiring (campaign lock, load, access recheck, save); only the session and the outside services are replaced. */
function deps(userId: string, over: Partial<PipelineDeps> = {}): PipelineDeps {
    return {
        ...defaultPipelineDeps,
        getUserId: async () => userId,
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
        logLocale: async () => 'uk',
        ...over,
    };
}

async function current() {
    const battle = await loadBattle(prisma, {
        battleId: ids.battle,
        campaignId: ids.campaign,
        userId: ids.dm,
    });

    if (!battle) throw new Error('battle not found');

    return battle;
}

type Reply = {
    status: number;
    body: { delta?: ClientBattleDelta; code?: string; version?: number };
};

const DAMAGE_ROLL = { [ids.player]: 8, [ids.dm]: 3 };

async function attackAs(
    userId: string,
    {
        expectedVersion,
        over,
    }: { expectedVersion?: number; over?: Partial<PipelineDeps> } = {}
): Promise<Reply> {
    const res = await runBattleMutation(
        new Request('http://x/api', {
            method: 'POST',
            body: JSON.stringify({
                attackerId: 'hero',
                targetId: 'gob',
                attackId: 'sword',
                d20Roll: 15,
                damageRolls: [DAMAGE_ROLL[userId]],
                ...(expectedVersion !== undefined && { expectedVersion }),
            }),
        }),
        { params, operation: 'attack' },
        deps(userId, over)
    );

    return { status: res.status, body: await res.json() };
}

/** What the two attacks touch: goblin HP, the hero's attack pool, the log and the version. */
async function stored() {
    const { scene, participants } = await current();

    const find = (id: string) =>
        participants.find((p) => p.basicInfo.id === id);

    const log = await loadRecentEvents(prisma, ids.battle);

    return {
        version: scene.version,
        goblinHp: find('gob')?.combatStats.currentHp,
        attacksLeft: find('hero')?.battleData.attacksLeft ?? 0,
        log: log.toSorted((a, b) => a.actionIndex - b.actionIndex),
    };
}

const damageIn = (reply: Reply) => {
    const change = reply.body.delta?.log
        .flatMap((e) => e.hpChanges)
        .find((c) => c.participantId === 'gob');

    if (!change) throw new Error('the reply has no goblin HP change');

    return change.change;
};

async function lockWaiters() {
    const [{ count }] = await prisma.$queryRaw<[{ count: number }]>`
        SELECT count(*)::int AS count FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;

    return count;
}

/** Holds the campaign row until `waiting` sessions queue behind it, so the requests really overlap. */
async function behindCampaignLock<T>(
    waiting: number,
    start: () => Promise<T>
): Promise<T> {
    let started: Promise<T> | undefined;

    await prisma.$transaction(
        async (tx) => {
            await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${ids.campaign} FOR UPDATE`;
            started = outsideWriteScope(start);
            started.catch(() => undefined);
            await vi.waitFor(
                async () => expect(await lockWaiters()).toBe(waiting),
                { timeout: 10_000, interval: 25 }
            );
        },
        { timeout: 20_000 }
    );

    return started as Promise<T>;
}

/** Resolves for everyone only once `size` callers have arrived. */
function barrier(size: number) {
    let arrived = 0;

    let open = () => {};

    const opened = new Promise<void>((resolve) => {
        open = resolve;
    });

    return () => {
        arrived += 1;

        if (arrived >= size) open();

        return opened;
    };
}

async function cleanup() {
    await prisma.battleScene.deleteMany({ where: { id: ids.battle } });
    await prisma.campaign.deleteMany({ where: { id: ids.campaign } });
    await prisma.user.deleteMany({
        where: { id: { in: [ids.player, ids.dm] } },
    });
}

describe.skipIf(!isLocalDevDatabaseEnv())(
    'parallel battle mutations (local DB)',
    () => {
        beforeAll(async () => {
            await cleanup();
            await prisma.user.createMany({
                data: [
                    {
                        id: ids.player,
                        email: 'parallel-player@x.test',
                        displayName: 'Player',
                    },
                    {
                        id: ids.dm,
                        email: 'parallel-dm@x.test',
                        displayName: 'DM',
                    },
                ],
            });
            await prisma.campaign.create({
                data: {
                    id: ids.campaign,
                    name: 'Parallel',
                    inviteCode: 'parallel-code',
                    dmUserId: ids.dm,
                    rules: { system: { key: 'dnd5e' } },
                    members: {
                        create: [
                            { userId: ids.player, role: 'player' },
                            { userId: ids.dm, role: 'dm' },
                        ],
                    },
                },
            });
        });

        beforeEach(async () => {
            await prisma.battleScene.deleteMany({ where: { id: ids.battle } });
            await prisma.battleScene.create({
                data: {
                    id: ids.battle,
                    campaignId: ids.campaign,
                    name: 'Parallel',
                    status: 'active',
                },
            });
            await saveBattle(prisma, await current(), {
                participants: [hero, goblin],
                pending: [],
                events: [],
            });
        });

        afterAll(async () => {
            await cleanup();
            await prisma.$disconnect();
        });

        it('queue on the campaign lock and both apply: consecutive versions, summed damage, both log entries', async () => {
            const { version, eventSeq } = (await current()).scene;

            const replies = await behindCampaignLock(2, () =>
                Promise.all([attackAs(ids.player), attackAs(ids.dm)])
            );

            expect(replies.map((r) => r.status)).toEqual([200, 200]);
            expect(
                replies.map((r) => r.body.delta?.version).toSorted()
            ).toEqual([version + 1, version + 2]);

            const [strong, weak] = replies.map(damageIn);

            expect(strong - weak).toBe(
                DAMAGE_ROLL[ids.player] - DAMAGE_ROLL[ids.dm]
            );

            const after = await stored();

            expect(after).toMatchObject({
                version: version + 2,
                goblinHp: GOBLIN_HP - strong - weak,
                attacksLeft: 0,
            });
            expect(after.log.map((e) => e.actionIndex)).toEqual([
                eventSeq + 1,
                eventSeq + 2,
            ]);

            const [first, second] = after.log.map((e) =>
                e.hpChanges.find((c) => c.participantId === 'gob')
            );

            expect(first?.oldHp).toBe(GOBLIN_HP);
            expect(second?.oldHp).toBe(first?.newHp);
        });

        it('two requests made from one screen version: the later one is refused with the live version, then passes with it', async () => {
            const { version } = (await current()).scene;

            const users = [ids.player, ids.dm];

            const replies = await behindCampaignLock(2, () =>
                Promise.all(
                    users.map((id) =>
                        attackAs(id, { expectedVersion: version })
                    )
                )
            );

            expect(replies.map((r) => r.status).toSorted()).toEqual([200, 409]);

            const applied = replies.find((r) => r.status === 200) as Reply;

            const refusedIndex = replies.findIndex((r) => r.status === 409);

            const refused = replies[refusedIndex].body;

            expect(refused).toMatchObject({
                code: 'conflict',
                version: version + 1,
            });

            const mid = await stored();

            expect(mid).toMatchObject({
                version: version + 1,
                goblinHp: GOBLIN_HP - damageIn(applied),
                attacksLeft: ATTACKS_LEFT - 1,
            });
            expect(mid.log).toHaveLength(1);

            const retry = await attackAs(users[refusedIndex], {
                expectedVersion: refused.version,
            });

            expect(retry.status).toBe(200);
            expect(await stored()).toMatchObject({
                version: version + 2,
                goblinHp: GOBLIN_HP - damageIn(applied) - damageIn(retry),
                attacksLeft: ATTACKS_LEFT - 2,
            });
        });

        it('without the campaign lock two mutations loaded from one version cannot overwrite each other', async () => {
            const { version } = (await current()).scene;

            const bothLoaded = barrier(2);

            const over: Partial<PipelineDeps> = {
                withWrite: undefined,
                loadBattle: async (args) => {
                    const loaded = await loadBattle(prisma, args);

                    await bothLoaded();

                    return loaded;
                },
            };

            const replies = await Promise.all([
                attackAs(ids.player, { over }),
                attackAs(ids.dm, { over }),
            ]);

            expect(replies.map((r) => r.status).toSorted()).toEqual([200, 409]);

            const applied = replies.find((r) => r.status === 200) as Reply;

            const after = await stored();

            expect(after).toMatchObject({
                version: version + 1,
                goblinHp: GOBLIN_HP - damageIn(applied),
                attacksLeft: ATTACKS_LEFT - 1,
            });
            expect(after.log).toHaveLength(1);
        });
    }
);
