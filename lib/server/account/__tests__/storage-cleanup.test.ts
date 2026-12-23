import { beforeEach, describe, expect, it, vi } from 'vitest';

const files = vi.hoisted(() => ({
    current: {} as Record<string, string[]>,
    touched: new Set<string>(),
    removed: [] as Array<{ bucket: string; paths: string[] }>,
    removeError: null as Error | null,
}));

const listing = (bucket: string, prefix: string) => {
    const names = new Map<string, string | null>();

    for (const path of files.current[bucket] ?? []) {
        if (!path.startsWith(`${prefix}/`)) continue;

        const [name, ...nested] = path.slice(prefix.length + 1).split('/');

        names.set(name, nested.length ? null : path);
    }

    return [...names].map(([name, id]) => ({ name, id }));
};

vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: {
            from: (bucket: string) => {
                files.touched.add(bucket);

                return {
                    list: async (
                        prefix: string,
                        { limit, offset }: { limit: number; offset: number }
                    ) => ({
                        data: listing(bucket, prefix).slice(
                            offset,
                            offset + limit
                        ),
                        error: null,
                    }),
                    remove: async (paths: string[]) => {
                        files.removed.push({ bucket, paths });

                        return { error: files.removeError };
                    },
                };
            },
        },
    }),
}));

import { planUserStorage, removeStoragePlan } from '../storage-cleanup';

beforeEach(() => {
    vi.stubEnv('STORAGE_DELETE', 'true');
    files.current = {};
    files.touched.clear();
    files.removed = [];
    files.removeError = null;
});

describe('planUserStorage', () => {
    it('takes only the files of the user and of the owned campaigns', async () => {
        files.current = {
            'user-avatars': ['u1/a.webp', 'u2/b.webp', 'u10/c.webp'],
            soundboard: ['u1/horn.mp3'],
            'world-maps': ['c1/deep/er/map.png', 'c1/top.png', 'c9/map.png'],
            avatars: ['c2/hero.webp', 'u1/not-a-campaign.webp'],
        };

        const plan = await planUserStorage('u1', ['c1', 'c2']);

        expect(
            Object.fromEntries(plan.map((p) => [p.bucket, p.paths.sort()]))
        ).toEqual({
            'user-avatars': ['u1/a.webp'],
            soundboard: ['u1/horn.mp3'],
            'world-maps': ['c1/deep/er/map.png', 'c1/top.png'],
            avatars: ['c2/hero.webp'],
        });
    });

    it('never opens the shared buckets', async () => {
        await planUserStorage('u1', ['c1']);

        expect([...files.touched].sort()).toEqual([
            'avatars',
            'battle-maps',
            'battle-music',
            'scene-slides',
            'soundboard',
            'user-avatars',
            'user-dice-images',
            'world-maps',
        ]);
    });

    it('reads past the first page of a large folder', async () => {
        files.current = {
            avatars: Array.from({ length: 1001 }, (_, i) => `c1/${i}.webp`),
        };

        const [plan] = await planUserStorage('u1', ['c1']);

        expect(plan.paths).toHaveLength(1001);
    });
});

describe('removeStoragePlan', () => {
    const paths = Array.from({ length: 250 }, (_, i) => `c1/${i}.webp`);

    it('removes every file in portions', async () => {
        await removeStoragePlan([{ bucket: 'avatars', paths }]);

        expect(files.removed.map((r) => r.paths.length)).toEqual([
            100, 100, 50,
        ]);
        expect(files.removed.flatMap((r) => r.paths)).toEqual(paths);
    });

    it('reports a storage error instead of hiding it', async () => {
        files.removeError = new Error('storage down');

        await expect(
            removeStoragePlan([{ bucket: 'avatars', paths }])
        ).rejects.toThrow('storage down');
    });
});
