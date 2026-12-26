import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const db = vi.hoisted(() => ({
    campaign: { findUnique: vi.fn(), update: vi.fn() },
    campaignRulesVersion: {
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
    },
    character: { count: vi.fn(async () => 0) },
    unit: { count: vi.fn(async () => 0) },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: (_id: string, cb: (tx: unknown) => unknown) =>
        cb(db),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { createContentOperationActions } from '@/lib/server/assistant/actions/content/operations';
import { updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import type { Actor } from '@/lib/utils/api/access/actor';
import type { RulesetPatch } from '@/lib/utils/rules/schema';

const dm = {
    campaignId: 'c1',
    isDM: true,
    via: 'session',
    scopes: null,
} as Actor;

const morale = { kind: 'changeMorale', delta: 1 };

const patch = (effect: object) =>
    ({
        customMechanics: {
            list: [
                {
                    id: 'm',
                    name: 'M',
                    enabled: true,
                    appliesTo: 'all',
                    ability: {
                        id: 'a',
                        name: 'M',
                        trigger: { event: 'turnStart' },
                        effects: [effect],
                    },
                },
            ],
        },
    }) as unknown as RulesetPatch;

const cases = {
    'at the top': morale,
    'inside a check': {
        kind: 'check',
        dice: '1d20',
        atLeast: 10,
        success: [morale],
    },
    'inside a condition': {
        kind: 'when',
        if: { type: 'hpBelow', who: 'self', percent: 50 },
        then: [morale],
    },
};

let rules: unknown;

beforeEach(() => {
    rules = { system: { key: 'dnd5e' } };
    db.campaign.findUnique.mockImplementation(async () => ({ rules }));
    db.campaign.update.mockReset();
});

describe('updateCampaignRules: effects of mechanics', () => {
    it.each(Object.entries(cases))(
        'rejects an effect of a module that is off %s',
        async (_, effect) => {
            await expect(updateCampaignRules(dm, patch(effect))).rejects.toMatchObject(
                { message: API_ERRORS.EFFECT_OUTSIDE_COMPOSITION, status: 422 }
            );
            expect(db.campaign.update).not.toHaveBeenCalled();
        }
    );

    it('keeps a stored one', async () => {
        rules = {
            system: { key: 'dnd5e' },
            ...patch(morale),
        };

        await expect(
            updateCampaignRules(dm, patch(morale))
        ).resolves.toBeDefined();
    });
});

describe('rules.update from the assistant', () => {
    const update = () =>
        createContentOperationActions().find((a) => a.id === 'rules.update')!;

    it('rejects a patch of the mechanics out loud', () => {
        const parsed = update().input.safeParse({ body: patch(morale) });

        expect(parsed.error?.issues[0].code).toBe('unrecognized_keys');
        expect(
            update().input.safeParse({ body: { items: { enabled: false } } })
                .success
        ).toBe(true);
    });

    it('leaves the stored mechanics as they were', async () => {
        rules = { system: { key: 'dnd5e' }, ...patch(morale) };

        const before = (rules as { customMechanics: unknown }).customMechanics;

        await updateCampaignRules(dm, { items: { enabled: false } });

        expect(
            db.campaign.update.mock.calls[0][0].data.rules.customMechanics
        ).toEqual(before);
    });
});
