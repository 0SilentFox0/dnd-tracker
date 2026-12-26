import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { battleRecordHttp } from '@/lib/server/battles/http';
import { prepareHttpBattleRecord } from '@/lib/server/battles/record/service';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(async () => ({ userId: 'dm' })),
}));
vi.mock('@/lib/server/battles/record/operation', () => ({
    admitBattleRecord: vi.fn(),
    runGuardedBattleRecordOperation: vi.fn(async (_a, run) => run()),
}));
vi.mock('@/lib/server/battles/record/service', () => ({
    prepareHttpBattleRecord: vi.fn(async (_c, _o, _b, raw) => raw),
    requireBattleId: (id: string) => id,
    writeBattleRecord: vi.fn(async () => ({ id: 'b1' })),
}));
vi.mock('@/lib/server/battles/read/battle', () => ({
    readBattleScene: vi.fn(async () => Response.json({ id: 'b1' })),
}));

const req = (body: string) =>
    new Request('http://x/api', { method: 'POST', body });

const big = JSON.stringify({ note: 'x'.repeat(BODY_LIMITS.default) });

describe('battle record request body', () => {
    beforeEach(() => vi.clearAllMocks());

    it('an audio command over the default limit is 413', async () => {
        const res = await battleRecordHttp(req(big), 'c1', 'audio', 'b1');

        expect(res.status).toBe(413);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.BODY_TOO_LARGE,
        });
        expect(prepareHttpBattleRecord).not.toHaveBeenCalled();
    });

    it('create and patch may carry a whole map', async () => {
        for (const operation of ['create', 'patch'] as const)
            expect(
                (await battleRecordHttp(req(big), 'c1', operation, 'b1'))
                    .status,
                operation
            ).toBe(200);

        const over = JSON.stringify({
            note: 'x'.repeat(BODY_LIMITS.battleMap),
        });

        expect((await battleRecordHttp(req(over), 'c1', 'create')).status).toBe(
            413
        );
    });

    it('malformed JSON stays 400', async () => {
        expect((await battleRecordHttp(req('{'), 'c1', 'create')).status).toBe(
            400
        );
    });
});
