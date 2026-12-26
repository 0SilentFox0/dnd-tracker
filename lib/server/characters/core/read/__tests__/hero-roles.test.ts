import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ heroRoles: undefined as unknown }));

vi.mock('@/lib/server/systems/lookup', () => ({
    systemServerOf: () => server,
}));

import { loadHeroRoles } from '@/lib/server/characters/core/read/hero-roles';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const heroes = [{ id: 'a' }, { id: 'b' }];

const load = async () =>
    Object.fromEntries(await loadHeroRoles(DEFAULT_RULES, 'c', heroes));

describe('loadHeroRoles', () => {
    beforeEach(() => {
        server.heroRoles = undefined;
    });

    it('a system without readers names no roles', async () => {
        expect(await load()).toEqual({});
    });

    it('joins the readers of the composition, a later module wins', async () => {
        const base = vi.fn(
            async () =>
                new Map([
                    ['a', { name: 'Wizard', level: 1 }],
                    ['b', { name: 'Soldier', level: 2 }],
                ])
        );

        const added = vi.fn(
            async () => new Map([['b', { name: 'Knight', level: 3 }]])
        );

        server.heroRoles = [base, added];

        expect(await load()).toEqual({
            a: { name: 'Wizard', level: 1 },
            b: { name: 'Knight', level: 3 },
        });
        expect(base).toHaveBeenCalledWith({ campaignId: 'c', heroes });
    });
});
