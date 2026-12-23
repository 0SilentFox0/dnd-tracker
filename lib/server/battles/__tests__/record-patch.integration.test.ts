import { QueryClient } from '@tanstack/react-query';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { battleCalls } from './support/battle-calls';
import { battleWorld, worldMap } from './support/battle-world';

import { BATTLE_CHANGED_ONLY_PARAM } from '@/lib/constants/battle-record';
import { prisma } from '@/lib/db';
import { battleQueryKey } from '@/lib/hooks/battles/keys';
import { writeBattlePatch } from '@/lib/hooks/battles/write-battle-delta';
import { battleRecordHttp } from '@/lib/server/battles/http';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { toInputJson } from '@/lib/utils/common/json';
import type { BattleScene } from '@/types/api';

const world = battleWorld('record-patch');

const { ids } = world;

const { get } = battleCalls(world);

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: async () => ({ userId: 'record-patch-dm' }),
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
});
