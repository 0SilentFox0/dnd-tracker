import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { readLevelUpPick } from '@/systems/d20/server/operations/class-level-up';

const post = (body?: string) =>
    new Request('http://x/api', { method: 'POST', body });

describe('readLevelUpPick', () => {
    it('reads a pick and tolerates an empty body', async () => {
        expect(await readLevelUpPick(post())).toEqual({});
        expect(await readLevelUpPick(post('  '))).toEqual({});
        expect(await readLevelUpPick(post('{"classId":"c"}'))).toEqual({
            classId: 'c',
        });
    });

    it('answers 400 to malformed JSON and 413 to an oversized body', async () => {
        const bad = (await readLevelUpPick(post('{'))) as Response;

        const big = (await readLevelUpPick(
            post(JSON.stringify({ classId: 'x'.repeat(BODY_LIMITS.default) }))
        )) as Response;

        expect(bad.status).toBe(400);
        expect(big.status).toBe(413);
        expect(await big.json()).toMatchObject({
            error: API_ERRORS.BODY_TOO_LARGE,
        });
    });
});
