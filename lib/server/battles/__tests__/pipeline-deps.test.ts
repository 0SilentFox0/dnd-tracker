import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    BATTLE_RATE_LIMITS,
    type BattleRateLimitScope,
} from '@/lib/utils/api/request/rate-limit';

const afterCallbacks: Array<() => unknown> = [];

const resolvers: Array<() => void> = [];

const trigger = vi.fn(
    () =>
        new Promise<void>((resolve) => {
            resolvers.push(resolve);
        })
);

vi.mock('next/server', async (importOriginal) => ({
    ...(await importOriginal<typeof import('next/server')>()),
    after: (cb: () => unknown) => afterCallbacks.push(cb),
}));

const clearShowBattle = vi.fn(async () => undefined);

vi.mock('@/lib/server/show/show-store', () => ({ clearShowBattle }));

vi.mock('@/lib/pusher/server', () => ({ pusherServer: { trigger } }));

const getRedisClient = vi.hoisted(() => vi.fn());

vi.mock('@/lib/redis', () => ({ getRedisClient }));

describe('defaultPipelineDeps.publish', () => {
    it('один after(), чий проміс завершується лише після всіх відправок у Pusher', async () => {
        const { defaultPipelineDeps } = await import(
            '@/lib/server/battles/pipeline-deps'
        );

        defaultPipelineDeps.publish([
            {
                channel: 'private-battle-b1',
                event: 'battle-delta',
                payload: {},
            },
            { channel: 'private-user-u1', event: 'turn-started', payload: {} },
        ]);

        expect(afterCallbacks).toHaveLength(1);

        const pending = afterCallbacks[0]() as Promise<unknown>;

        expect(pending).toBeInstanceOf(Promise);

        let done = false;

        void pending.then(() => {
            done = true;
        });
        await Promise.resolve();
        expect(done).toBe(false);

        resolvers.forEach((r) => r());
        await pending;
        expect(done).toBe(true);
        expect(trigger).toHaveBeenCalledWith(
            'private-battle-b1',
            'battle-delta',
            {}
        );
        expect(trigger).toHaveBeenCalledWith(
            'private-user-u1',
            'turn-started',
            {}
        );
    });
});

describe('defaultPipelineDeps.onLeftActive', () => {
    it('знімає виклик «До бою!» через after()', async () => {
        const { defaultPipelineDeps } = await import(
            '@/lib/server/battles/pipeline-deps'
        );

        afterCallbacks.length = 0;
        defaultPipelineDeps.onLeftActive?.('c1', 'b1');
        expect(clearShowBattle).not.toHaveBeenCalled();
        await afterCallbacks[0]();
        expect(clearShowBattle).toHaveBeenCalledWith('c1', 'b1');
    });
});

describe('defaultPipelineDeps.rateLimit in a production Redis outage', () => {
    afterEach(() => vi.unstubAllEnvs());

    const brokenRedis = new Proxy(
        {},
        {
            get: () => () => {
                throw new Error('down');
            },
        }
    );

    const cases = (
        Object.keys(BATTLE_RATE_LIMITS) as BattleRateLimitScope[]
    ).flatMap((scope) => [
        [scope, 'not configured', null] as const,
        [scope, 'failing', brokenRedis] as const,
    ]);

    it.each(cases)(
        '%s, Redis %s: the game goes on under the memory limit',
        async (scope, state, redis) => {
            vi.stubEnv('NODE_ENV', 'production');
            vi.stubEnv('VERCEL_ENV', 'production');
            vi.stubEnv('RATE_LIMIT_ALLOW_MEMORY', '');
            vi.spyOn(console, 'error').mockImplementation(() => {});
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            getRedisClient.mockReturnValue(redis);

            const { defaultPipelineDeps } = await import(
                '@/lib/server/battles/pipeline-deps'
            );

            const hit = () =>
                defaultPipelineDeps.rateLimit({
                    userId: `dm-${state}`,
                    scope,
                    battleId: 'b1',
                });

            for (let i = 0; i < BATTLE_RATE_LIMITS[scope].limit; i++)
                expect((await hit()).allowed).toBe(true);

            const over = await hit();

            expect(over.allowed).toBe(false);
            expect(over).not.toHaveProperty('unavailable');
        }
    );
});
