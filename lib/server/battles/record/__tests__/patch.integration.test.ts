import { QueryClient } from '@tanstack/react-query';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { BATTLE_CHANGED_ONLY_PARAM } from '@/lib/constants/battle/record';
import { prisma } from '@/lib/db';
import { battleQueryKey } from '@/lib/hooks/battles/keys';
import { writeBattlePatch } from '@/lib/hooks/battles/write-battle-delta';
import { battleCalls } from '@/lib/server/battles/__tests__/support/battle-calls';
import { battleWorld, worldMap, worldTerrain } from '@/lib/server/battles/__tests__/support/battle-world';
import { battleRecordHttp } from '@/lib/server/battles/http';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleScene } from '@/types/api';

const world = battleWorld('record-patch');

const { ids } = world;

const { get, run, misses } = battleCalls(world);

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: async () => ({ userId: 'record-patch-dm' }),
}));

// a PATCH that changes the map answers with the whole scene, read for the session
vi.mock('@/lib/auth', async (original) => ({
    ...(await original<typeof import('@/lib/auth')>()),
    getSessionUserId: async () => 'record-patch-dm',
}));

const setup = Array.from({ length: 11 }, (_, i) => ({
    id: `unit-${i}`,
    type: 'unit',
    side: i < 5 ? 'ally' : 'enemy',
    quantity: 1,
}));

const zones = {
    ally: [{ x: 0, y: 0, w: 3, h: 9 }],
    enemy: [{ x: 38, y: 0, w: 9, h: 9 }],
};

const scene = async () => JSON.parse((await get(ids.dm)).text) as BattleScene;

const patch = async (body: unknown) => {
    const res = await battleRecordHttp(
        new Request(`http://x/api?${BATTLE_CHANGED_ONLY_PARAM}=1`, {
            method: 'PATCH',
            body: JSON.stringify(body),
        }),
        ids.campaign,
        'patch',
        ids.battle
    );

    const text = await res.text();

    expect(res.status, text).toBe(200);

    return { text, answer: JSON.parse(text) };
};

describe.skipIf(!isLocalDevDatabaseEnv())('battle PATCH (S3-8)', () => {
    beforeAll(world.setup);
    beforeEach(world.restart);

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    const prepare = () =>
        prisma.battleScene.update({
            where: { id: ids.battle },
            data: {
                status: 'prepared',
                startedAt: null,
                participants: toInputJson(setup),
                battleParticipants: { deleteMany: {} },
            },
        });

    // the setup form sends all its fields on every save
    const form = { name: 'record-patch', participants: setup, map: worldMap() };

    it.each<[string, boolean, object]>([
        ['prepared: new name', true, { ...form, name: 'Gate' }],
        ['prepared: text and timer', true, { ...form, description: 'Night', turnTimerSeconds: 90 }],
        ['prepared: fewer participants', true, { ...form, participants: [] }],
        ['prepared: start zones', true, { startZones: zones }],
        ['running: name and timer', false, { name: 'Gate', turnTimerSeconds: 90 }],
        ['running: setup list', false, { name: 'Gate', participants: [] }],
    ])('%s: the merged cache equals a new GET', async (_name, prepared, body) => {
        if (prepared) await prepare();

        const client = new QueryClient();

        const key = battleQueryKey(ids.campaign, ids.battle);

        client.setQueryData(key, await scene());

        const { text, answer } = await patch(body);

        await writeBattlePatch(client, key, answer);

        const fresh = await get(ids.dm);

        expect(JSON.parse(JSON.stringify(client.getQueryData(key)))).toEqual(
            JSON.parse(fresh.text)
        );
        // measured on 2026-12-23: 66-139 bytes; the scene was 21 KB before the start and 152 KB in a running battle
        expect(text.length).toBeLessThan(500);
    });

    it.each([
        ['another terrain', { '1:1': { kind: 'difficult', difficult: true } }],
        ['no terrain', undefined],
    ])('running: a rollback to before a PATCH with %s returns the old one', async (_name, terrain) => {
        const stored = async () => (await world.current()).meta.map?.terrain;

        await misses(2);
        await patch({ map: { ...worldMap(), terrain } });
        expect(await stored()).toEqual(terrain);
        await misses(1);

        const history = await prisma.battleSnapshot.findMany({
            where: { battleId: ids.battle },
            orderBy: { seq: 'asc' },
            select: { seq: true },
        });

        expect(history).toHaveLength(3);

        await run('rollback', { actionIndex: history[2].seq });
        expect(await stored()).toEqual(terrain);

        await run('rollback', { actionIndex: history[1].seq });
        expect(await stored()).toEqual(worldTerrain());
    });
});
