import { NextResponse } from 'next/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));
vi.mock('@/systems/wfrpcreation/server/draft/create-wfrp-draft', () => ({
    createWfrpDraft: vi.fn(async () => NextResponse.json({ wfrp: true })),
}));
vi.mock('@/lib/server/systems/lookup', async (importOriginal) => {
    const actual =
        await importOriginal<typeof import('@/lib/server/systems/lookup')>();

    return {
        ...actual,
        systemServerOf: (rules: Parameters<typeof actual.systemServerOf>[0]) =>
            rules.system.key === 'stub'
                ? ({} as ReturnType<typeof actual.systemServerOf>)
                : actual.systemServerOf(rules),
    };
});

import * as apiAuth from '@/lib/utils/api/api-auth';
import { createWfrpDraft } from '@/systems/wfrpcreation/server/draft/create-wfrp-draft';

let createDraft: typeof import('../create-draft').createDraft;

beforeAll(async () => {
    await import('@/lib/server/systems/registry');
    createDraft = (await import('../create-draft')).createDraft;
}, 30_000);

const as = (rules: object) =>
    vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
        userId: 'u1',
        campaign: { rules, members: [] },
    } as never);

const post = () =>
    createDraft(new Request('http://x', { method: 'POST', body: '{}' }), 'c1');

describe('createDraft system dispatch', () => {
    it('wfrp campaigns go to the wfrp handler', async () => {
        as(WFRP_RULES);

        expect(await (await post()).json()).toEqual({ wfrp: true });
        expect(createWfrpDraft).toHaveBeenCalled();
    });

    it('a wfrp campaign stored without the creation module takes no drafts', async () => {
        vi.mocked(createWfrpDraft).mockClear();
        as({
            ...WFRP_RULES,
            system: { key: 'wfrp', modules: ['-wfrpcreation'] },
        });

        expect((await post()).status).toBe(409);
        expect(createWfrpDraft).not.toHaveBeenCalled();
    });

    it('a system without a drafts slot -> 409, also on update', async () => {
        as({
            ...DEFAULT_RULES,
            system: { ...DEFAULT_RULES.system, key: 'stub' },
        });

        expect((await post()).status).toBe(409);

        const { updateDraft } = await import(
            '../../[characterId]/draft/update-draft'
        );

        expect(
            (
                await updateDraft(
                    new Request('http://x', { method: 'PATCH', body: '{}' }),
                    'c1',
                    'h1'
                )
            ).status
        ).toBe(409);
    });
});
