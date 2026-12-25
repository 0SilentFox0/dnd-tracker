import { describe, expect, it, vi } from 'vitest';

import { BattleStatus } from '@/lib/constants/battle';
import {
    readBattleEvents,
    readBattleScene,
} from '@/lib/server/battles/read-battle';
import { ContentError } from '@/lib/server/content/errors';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { readScenePreview } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const hero = createMockParticipant({
    basicInfo: {
        ...createMockParticipant().basicInfo,
        id: 'hero',
        controlledBy: 'u-player',
    },
});

function loaded(
    over: Partial<LoadedBattle & { isMember: boolean }> = {}
): LoadedBattle & { isMember: boolean } {
    return {
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex: 0,
            version: 3,
            eventSeq: 4,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
        },
        meta: {
            name: 'Бій',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: DEFAULT_RULES,
            critChoiceByDm: false,
            map: null,
            createdAt: new Date('2026-01-01'),
        },
        participants: [hero],
        pending: [],
        isDM: false,
        isMember: true,
        ...over,
    };
}

function deps(over: Partial<PipelineDeps> = {}): PipelineDeps {
    return {
        getUserId: vi.fn(async () => 'u-player'),
        rateLimit: vi.fn(),
        loadBattle: vi.fn(async () => loaded()),
        saveBattle: vi.fn(),
        publish: vi.fn(),
        loadRecentEvents: vi.fn(async () => []),
        ...over,
    } as PipelineDeps;
}

const params = { id: 'c1', battleId: 'b1' };

const readDeps = (
    access: { version: number; isMember: boolean; isDM?: boolean } | null
) =>
    ({
        loadAccess: vi.fn(async () => access),
    }) as unknown as Parameters<typeof readBattleScene>[3];

describe('readBattleScene', () => {
    it('401 without a session', async () => {
        const res = await readBattleScene(
            params,
            deps({ getUserId: async () => null })
        );

        expect(res.status).toBe(401);
    });

    it('404 when the battle is not found', async () => {
        const res = await readBattleScene(
            params,
            deps({ loadBattle: async () => null })
        );

        expect(res.status).toBe(404);
    });

    it('403 for a non-member', async () => {
        const res = await readBattleScene(
            params,
            deps({ loadBattle: async () => loaded({ isMember: false }) })
        );

        expect(res.status).toBe(403);
    });

    it('answers the scene without saving or publishing', async () => {
        const d = deps();

        const res = await readBattleScene(params, d);

        const body = await res.json();

        expect(res.status).toBe(200);
        expect(body.id).toBe('b1');
        expect(body.version).toBe(3);
        expect(
            body.initiativeOrder.map(
                (p: { basicInfo: { id: string } }) => p.basicInfo.id
            )
        ).toEqual(['hero']);
        expect(d.saveBattle).not.toHaveBeenCalled();
        expect(d.publish).not.toHaveBeenCalled();
        expect(d.rateLimit).not.toHaveBeenCalled();
    });

    it('a player gets enemies as a health bucket, the DM gets exact stats', async () => {
        const goblin = createMockParticipant({
            basicInfo: {
                ...createMockParticipant().basicInfo,
                id: 'gob',
                side: 'enemy',
                controlledBy: 'dm',
            },
            combatStats: {
                ...createMockParticipant().combatStats,
                maxHp: 40,
                currentHp: 30,
                armorClass: 17,
            },
        });

        const order = [hero, goblin];

        const read = async (isDM: boolean) =>
            (
                await readBattleScene(
                    params,
                    deps({
                        loadBattle: async () =>
                            loaded({ participants: order, isDM }),
                    })
                )
            ).json();

        const player = await read(false);

        expect(player.initiativeOrder[1].combatStats).toMatchObject({
            maxHp: 100,
            currentHp: 75,
            armorClass: 0,
        });
        expect(player.initiativeOrder[0].combatStats.armorClass).toBe(
            hero.combatStats.armorClass
        );

        const dm = await read(true);

        expect(dm.initiativeOrder[1].combatStats).toMatchObject({
            maxHp: 40,
            currentHp: 30,
            armorClass: 17,
        });
    });

    it('sets a version ETag on the scene', async () => {
        const res = await readBattleScene(params, deps());

        expect(res.headers.get('ETag')).toBe('W/"b4-3-p-u-player"');
        expect(res.headers.get('Cache-Control')).toBe('private, no-cache');
    });

    it('304 without loading the scene when If-None-Match matches version and viewer', async () => {
        const d = deps();

        const res = await readBattleScene(
            params,
            d,
            'W/"b4-3-p-u-player"',
            readDeps({ version: 3, isMember: true })
        );

        expect(res.status).toBe(304);
        expect(d.loadBattle).not.toHaveBeenCalled();
    });

    it('answers the full scene when the version moved or the viewer role differs', async () => {
        const stale = await readBattleScene(
            params,
            deps(),
            'W/"b4-2-p-u-player"',
            readDeps({ version: 3, isMember: true })
        );

        const otherRole = await readBattleScene(
            params,
            deps(),
            'W/"b4-3-dm-u-player"',
            readDeps({ version: 3, isMember: true })
        );

        expect(stale.status).toBe(200);
        expect(otherRole.status).toBe(200);
    });

    it('answers the full scene to an ETag of the old payload format', async () => {
        const res = await readBattleScene(
            params,
            deps(),
            'W/"b4-p-u-player"',
            readDeps({ version: 3, isMember: true })
        );

        expect(res.status).toBe(200);
    });

    describe('without the campaign lock', () => {
        const at = (version: number) => {
            const base = loaded();

            return { ...base, scene: { ...base.scene, version } };
        };

        const lock = () =>
            vi.fn(async (_id: string, cb: () => Promise<unknown>) => cb());

        const reads = (
            loads: number[],
            checks: Array<number | null>,
            withWrite = lock()
        ) => {
            const loadBattle = vi.fn<PipelineDeps['loadBattle']>();

            const loadVersion = vi.fn<
                NonNullable<PipelineDeps['loadVersion']>
            >();

            for (const v of loads) loadBattle.mockResolvedValueOnce(at(v));
            for (const v of checks) loadVersion.mockResolvedValueOnce(v);

            return deps({
                loadBattle,
                loadVersion,
                withWrite: withWrite as unknown as PipelineDeps['withWrite'],
            });
        };

        it('an unchanged version is answered after one read', async () => {
            const d = reads([3], [3]);

            const res = await readBattleScene(params, d);

            expect(res.status).toBe(200);
            expect(d.loadBattle).toHaveBeenCalledTimes(1);
            expect(d.withWrite).not.toHaveBeenCalled();
        });

        it('a write that landed between the queries is read again', async () => {
            const d = reads([3, 4], [4, 4]);

            const res = await readBattleScene(params, d);

            expect((await res.json()).version).toBe(4);
            expect(res.headers.get('ETag')).toBe('W/"b4-4-p-u-player"');
            expect(d.loadBattle).toHaveBeenCalledTimes(2);
            expect(d.withWrite).not.toHaveBeenCalled();
        });

        it('a read that keeps losing to writers queues behind them', async () => {
            const d = reads([3, 4, 5, 6], [4, 5, 6]);

            const res = await readBattleScene(params, d);

            expect((await res.json()).version).toBe(6);
            expect(d.withWrite).toHaveBeenCalledTimes(1);
            expect(d.withWrite).toHaveBeenCalledWith(
                'c1',
                expect.any(Function)
            );
        });

        it('a lock failure keeps its status', async () => {
            const d = reads(
                [3, 4, 5],
                [4, 5, 6],
                vi.fn(async () => {
                    throw new ContentError('campaign_not_found', 404);
                })
            );

            expect((await readBattleScene(params, d)).status).toBe(404);
        });

        it('a battle deleted during the read is a 404', async () => {
            const d = reads([3], [null]);

            vi.mocked(d.loadBattle).mockResolvedValueOnce(null);

            expect((await readBattleScene(params, d)).status).toBe(404);
        });
    });
});

describe('readScenePreview', () => {
    it('builds the full scene with recent events and no mutation', async () => {
        const loadRecentEvents = vi.fn(async () => []);

        const preview = await readScenePreview(
            'u-player',
            loaded(),
            { includeRecentEvents: 5 },
            { loadRecentEvents }
        );

        expect(loadRecentEvents).toHaveBeenCalledWith('b1', 5);
        expect(preview.id).toBe('b1');
        expect(preview.initiativeOrder).toHaveLength(1);
    });

    it('loads knowledge for a player who does not see enemy stats', async () => {
        const loadKnowledge = vi.fn(async () => ({}));

        await readScenePreview(
            'u-player',
            loaded(),
            { includeKnowledge: true },
            { loadRecentEvents: async () => [], loadKnowledge }
        );
        expect(loadKnowledge).toHaveBeenCalledWith('b1');
    });

    it('skips knowledge for the DM', async () => {
        const loadKnowledge = vi.fn(async () => ({}));

        await readScenePreview(
            'dm',
            loaded({ isDM: true }),
            { includeKnowledge: true },
            { loadRecentEvents: async () => [], loadKnowledge }
        );
        expect(loadKnowledge).not.toHaveBeenCalled();
    });
});

describe('readBattleScene: prepared battle', () => {
    const audio = {
        trackId: 't1',
        track: null,
        playing: true,
        offsetSec: 0,
        startedAt: 1,
        seq: 2,
    };

    const prepared = (isDM: boolean) => {
        const base = loaded();

        return loaded({
            isDM,
            scene: {
                ...base.scene,
                status: BattleStatus.PREPARED,
                pendingChoice: { secret: true } as never,
                sceneState: { key: 'd20', data: {} } as never,
            },
            meta: {
                ...base.meta,
                description: 'Ambush at the bridge',
                setup: [{ id: 'u1', type: 'unit', side: 'enemy', quantity: 7 }],
                map: { cols: 4, rows: 4, background: null, opacity: 1 },
                mapRef: { mapId: 'm1', version: 1 },
                mapState: { fog: { enabled: true } } as never,
                turnTimerSeconds: 90,
                audio,
            },
        });
    };

    const read = async (isDM: boolean) => {
        const d = deps({
            loadBattle: async () => prepared(isDM),
            loadKnowledge: vi.fn(async () => ({})),
        });

        return { d, body: await (await readBattleScene(params, d)).json() };
    };

    it('a player gets only the waiting-screen stub, without reading the log', async () => {
        const { d, body } = await read(false);

        const { rules, ...stub } = body;

        expect(rules.system).toEqual(DEFAULT_RULES.system);
        expect(stub).toEqual({
            id: 'b1',
            campaignId: 'c1',
            name: 'Бій',
            status: 'prepared',
            version: 3,
            participants: [],
            initiativeOrder: [],
            battleLog: [],
            currentRound: 1,
            currentTurnIndex: 0,
            createdAt: '1970-01-01T00:00:00.000Z',
            isDM: false,
            userRole: 'player',
        });
        expect(d.loadRecentEvents).not.toHaveBeenCalled();
        expect(d.loadKnowledge).not.toHaveBeenCalled();
    });

    it('the DM still gets everything', async () => {
        const { body } = await read(true);

        expect(body).toMatchObject({
            isDM: true,
            description: 'Ambush at the bridge',
            participants: [{ id: 'u1', quantity: 7 }],
            map: { cols: 4 },
            mapRef: { mapId: 'm1' },
            audio,
        });
        expect(body.initiativeOrder).toHaveLength(1);
    });
});

describe('readBattleEvents redaction', () => {
    const enemy = createMockParticipant({
        basicInfo: {
            ...createMockParticipant().basicInfo,
            id: 'e',
            side: 'enemy',
        },
    });

    const raw = {
        events: [
            {
                targets: [{ participantId: 'e', participantName: 'x' }],
                actorId: 'e',
                actionDetails: { targetAC: 15, aimCell: { x: 9, y: 9 } },
                log: ['ok'],
            },
        ],
        hasMore: false,
    };

    const readDeps = (isDM: boolean) => ({
        getUserId: vi.fn(async () => 'u-player'),
        loadAccess: vi.fn(async () => ({
            version: 1,
            status: BattleStatus.ACTIVE,
            isMember: true,
            isDM,
        })),
        loadEventsBefore: vi.fn(async () => raw as never),
        loadAllEvents: vi.fn(),
        loadRedactionCtx: vi.fn(async () => ({
            participants: [enemy],
            rules: DEFAULT_RULES,
        })),
    });

    it('гравець отримує відредаговану сторінку', async () => {
        const res = await readBattleEvents(
            params,
            { before: 5, limit: 10 },
            readDeps(false)
        );

        const { actionDetails } = (await res.json()).events[0];

        expect(actionDetails).not.toHaveProperty('targetAC');
        expect(actionDetails).not.toHaveProperty('aimCell');
    });

    it('бій зник — 404 замість правил за замовчуванням', async () => {
        const d = {
            ...readDeps(false),
            loadRedactionCtx: vi.fn(async () => null),
        };

        expect(
            (await readBattleEvents(params, { before: 5, limit: 10 }, d)).status
        ).toBe(404);
    });

    it('ДМ отримує сиру сторінку без читання учасників', async () => {
        const d = readDeps(true);

        const res = await readBattleEvents(params, { before: 5, limit: 10 }, d);

        expect((await res.json()).events[0].actionDetails.targetAC).toBe(15);
        expect(d.loadRedactionCtx).not.toHaveBeenCalled();
    });
});
