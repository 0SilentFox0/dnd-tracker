import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    $queryRaw: vi.fn(),
    campaign: { findUnique: vi.fn(), update: vi.fn() },
    campaignRulesVersion: {
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
    },
    battleScene: { count: vi.fn().mockResolvedValue(0) },
    character: { count: vi.fn() },
    unit: { count: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/content/access', () => ({ assertCan: vi.fn() }));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: (_id: string, cb: (tx: unknown) => unknown) =>
        cb(db),
}));
vi.mock('@/lib/server/campaigns/rules/condition-usage', () => ({
    findCustomConditionUsage: vi.fn(),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import type { Actor } from '@/lib/utils/api/access/actor';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';

const actor = { campaignId: 'c1', via: 'session' } as Actor;

const system = { key: 'dnd5e' };

const stored = (magicLayers?: Record<string, unknown>) =>
    db.campaign.findUnique.mockResolvedValue({
        rules: {
            system,
            ...(magicLayers && {
                magicLayers: { ...MAGIC_LAYERS_DEFAULTS, ...magicLayers },
            }),
        },
    });

const characters = (count: number) =>
    db.character.count.mockResolvedValue(count);

const toMana = { magicLayers: { payment: 'mana' as const } };

const nothingWritten = () => {
    expect(db.campaign.update).not.toHaveBeenCalled();
    expect(db.campaignRulesVersion.create).not.toHaveBeenCalled();
};

describe('a new payment of spells with heroes in the campaign', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        stored();
        db.unit.count.mockResolvedValue(0);
        db.battleScene.count.mockResolvedValue(0);
    });

    it('asks for a confirmation and writes neither the rules nor a version', async () => {
        characters(1);

        await expect(updateCampaignRules(actor, toMana)).rejects.toMatchObject(
            { message: API_ERRORS.MAGIC_PAYMENT_CONFIRM, status: 409 }
        );
        nothingWritten();
        // every character counts: a draft, a fighter, the DM's own
        expect(db.character.count).toHaveBeenLastCalledWith({
            where: { campaignId: 'c1' },
        });
    });

    it('asks on the way back to the payment of the system too', async () => {
        stored({ payment: 'mana' });
        characters(1);

        await expect(
            updateCampaignRules(actor, { magicLayers: { payment: 'system' } })
        ).rejects.toMatchObject({ status: 409 });
        nothingWritten();
    });

    it('waits for the active battle', async () => {
        characters(1);
        db.battleScene.count.mockResolvedValue(1);

        await expect(updateCampaignRules(actor, toMana)).rejects.toMatchObject(
            { message: API_ERRORS.MAGIC_PAYMENT_IN_BATTLE, status: 409 }
        );
        nothingWritten();
    });

    it('does not take a confirmation from a token', async () => {
        characters(1);

        await expect(
            updateCampaignRules(
                { ...actor, via: 'token' } as Actor,
                { ...toMana, conversion: 'seen' }
            )
        ).rejects.toMatchObject({
            message: API_ERRORS.MAGIC_PAYMENT_CONFIRM,
            status: 409,
        });
        nothingWritten();
    });

    it('passes without characters, under a full row lock taken before the count', async () => {
        characters(0);

        await updateCampaignRules(actor, toMana);

        const [sql] = db.$queryRaw.mock.calls[0] as [TemplateStringsArray];

        expect(sql.join('?')).toMatch(/FOR UPDATE$/);
        expect(db.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
            db.character.count.mock.invocationCallOrder.at(-1)!
        );
        expect(db.campaign.update).toHaveBeenCalled();
    });

    it('leaves prices and recovery open', async () => {
        stored({ payment: 'mana' });
        characters(2);

        const view = await updateCampaignRules(actor, {
            magicLayers: {
                prices: [1, 2, 3, 4, 5, 6, 7, 8, 9],
                recovery: { short: 'half', perRound: 1, start: 'full' },
            },
        });

        expect(view.magicLayers.prices[0]).toBe(1);
        expect(db.$queryRaw).not.toHaveBeenCalled();
        expect(db.campaign.update).toHaveBeenCalled();
    });
});
