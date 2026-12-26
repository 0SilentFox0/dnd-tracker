import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import {
    clearUserDiceStyle,
    commitUserDiceImage,
    createUserDiceImageTicket,
    getCampaignDiceStyles,
    getUserDiceStyle,
    saveUserDiceStyle,
} from '@/lib/server/users/dice-style';

const db = vi.hoisted(() => ({
    user: { findUnique: vi.fn(), updateMany: vi.fn(), findMany: vi.fn() },
    campaign: { findUnique: vi.fn() },
}));

const images = vi.hoisted(() => ({
    ownedPath: vi.fn(),
    list: vi.fn(),
    removeNames: vi.fn(),
    createTicket: vi.fn(),
}));

const plans = vi.hoisted(() => ({
    getUserPlan: vi.fn(),
    getUserPlans: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/billing/entitlements', async (importOriginal) => ({
    ...(await importOriginal<
        typeof import('@/lib/server/billing/entitlements')
    >()),
    getUserPlan: plans.getUserPlan,
    getUserPlans: plans.getUserPlans,
}));
vi.mock('@/lib/supabase/storage/user-dice-image-storage', () => ({
    userDiceImages: images,
}));

const mine = (name: string) => `https://p.supabase.co/x/u1/${name}`;

beforeEach(() => {
    vi.clearAllMocks();
    plans.getUserPlan.mockResolvedValue('hero');
    plans.getUserPlans.mockResolvedValue(
        new Map([
            ['dm', 'hero'],
            ['p1', 'hero'],
            ['p2', 'hero'],
        ])
    );
    images.ownedPath.mockImplementation((id: string, url: string) =>
        url.includes(`/${id}/`) ? `${id}/${url.split('/').pop()}` : null
    );
    images.list.mockResolvedValue([]);
    images.removeNames.mockResolvedValue(undefined);
});

describe('getUserDiceStyle', () => {
    it('returns null for a corrupt row', async () => {
        db.user.findUnique.mockResolvedValue({ diceStyle: { faces: {} } });

        expect(await getUserDiceStyle('u1')).toBeNull();
    });

    it('returns a valid style', async () => {
        db.user.findUnique.mockResolvedValue({ diceStyle: CLASSIC_DICE_STYLE });

        expect(await getUserDiceStyle('u1')).toEqual(CLASSIC_DICE_STYLE);
    });

    it('falls back to the standard style for a custom one without the plan feature', async () => {
        const custom = { ...CLASSIC_DICE_STYLE, preset: null, ink: '#123456' };

        db.user.findUnique.mockResolvedValue({ diceStyle: custom });
        plans.getUserPlan.mockResolvedValue('free');

        expect(await getUserDiceStyle('u1')).toEqual(CLASSIC_DICE_STYLE);

        plans.getUserPlan.mockResolvedValue('hero');

        expect(await getUserDiceStyle('u1')).toEqual(custom);
    });

    it('keeps a standard preset on the free plan', async () => {
        db.user.findUnique.mockResolvedValue({ diceStyle: CLASSIC_DICE_STYLE });
        plans.getUserPlan.mockResolvedValue('free');

        expect(await getUserDiceStyle('u1')).toEqual(CLASSIC_DICE_STYLE);
    });
});

describe('saveUserDiceStyle', () => {
    it('rejects a foreign image without writing', async () => {
        const r = await saveUserDiceStyle('u1', {
            ...CLASSIC_DICE_STYLE,
            imageUrl: 'https://p.supabase.co/x/u2/a.webp',
        });

        expect(r).toEqual({ ok: false, message: API_ERRORS.INVALID_BODY });
        expect(db.user.updateMany).not.toHaveBeenCalled();
    });

    it('returns NOT_FOUND when no row updated', async () => {
        db.user.updateMany.mockResolvedValue({ count: 0 });

        expect(await saveUserDiceStyle('u1', CLASSIC_DICE_STYLE)).toEqual({
            ok: false,
            message: API_ERRORS.NOT_FOUND,
        });
    });

    it('writes the style', async () => {
        db.user.updateMany.mockResolvedValue({ count: 1 });

        const r = await saveUserDiceStyle('u1', CLASSIC_DICE_STYLE);

        expect(r).toEqual({ ok: true, value: CLASSIC_DICE_STYLE });
        expect(db.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1' },
            data: { diceStyle: CLASSIC_DICE_STYLE },
        });
    });

    it('lets a free user save a standard preset', async () => {
        plans.getUserPlan.mockResolvedValue('free');
        db.user.updateMany.mockResolvedValue({ count: 1 });

        expect((await saveUserDiceStyle('u1', CLASSIC_DICE_STYLE)).ok).toBe(
            true
        );
    });

    it.each([
        ['an image', { imageUrl: mine('a.webp') }],
        ['no preset', { preset: null }],
        ['edited colors', { ink: '#123456' }],
    ])('blocks a free user saving %s', async (_name, patch) => {
        plans.getUserPlan.mockResolvedValue('free');

        await expect(
            saveUserDiceStyle('u1', { ...CLASSIC_DICE_STYLE, ...patch })
        ).rejects.toMatchObject({ status: 403 });
        expect(db.user.updateMany).not.toHaveBeenCalled();
    });

    it('keeps the saved image and removes every other object', async () => {
        db.user.updateMany.mockResolvedValue({ count: 1 });
        images.list.mockResolvedValue([
            { name: 'keep.webp', createdAt: Date.now() },
            { name: 'draft.webp', createdAt: Date.now() },
        ]);

        await saveUserDiceStyle('u1', {
            ...CLASSIC_DICE_STYLE,
            imageUrl: mine('keep.webp'),
        });

        expect(images.removeNames).toHaveBeenCalledWith('u1', ['draft.webp']);
    });

    it('removes all objects when the image was cleared', async () => {
        db.user.updateMany.mockResolvedValue({ count: 1 });
        images.list.mockResolvedValue([{ name: 'old.webp', createdAt: 0 }]);

        await saveUserDiceStyle('u1', CLASSIC_DICE_STYLE);

        expect(images.removeNames).toHaveBeenCalledWith('u1', ['old.webp']);
    });
});

describe('clearUserDiceStyle', () => {
    it('sets SQL NULL and removes images', async () => {
        db.user.updateMany.mockResolvedValue({ count: 1 });
        images.list.mockResolvedValue([{ name: 'a.webp', createdAt: 0 }]);

        const r = await clearUserDiceStyle('u1');

        expect(r.ok).toBe(true);
        expect(db.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1' },
            data: { diceStyle: Prisma.DbNull },
        });
        expect(images.removeNames).toHaveBeenCalledWith('u1', ['a.webp']);
    });
});

describe('dice image plan gate', () => {
    it('blocks commit and ticket without customDice', async () => {
        plans.getUserPlan.mockResolvedValue('free');

        await expect(
            commitUserDiceImage('u1', mine('a.webp'))
        ).rejects.toMatchObject({ status: 403 });
        await expect(
            createUserDiceImageTicket('u1', 'image/webp')
        ).rejects.toMatchObject({ status: 403 });
        expect(images.createTicket).not.toHaveBeenCalled();
    });
});

describe('commitUserDiceImage', () => {
    it('rejects a foreign url', async () => {
        const r = await commitUserDiceImage('u1', 'https://p.supabase.co/x/u2/a.webp');

        expect(r).toEqual({ ok: false, message: API_ERRORS.INVALID_BODY });
    });

    it('removes only stale other objects', async () => {
        db.user.findUnique.mockResolvedValue({ diceStyle: null });
        images.list.mockResolvedValue([
            { name: 'new.webp', createdAt: Date.now() },
            { name: 'old.webp', createdAt: Date.now() - 20 * 60 * 1000 },
            { name: 'fresh.webp', createdAt: Date.now() - 1000 },
        ]);

        const r = await commitUserDiceImage('u1', mine('new.webp'));

        expect(r).toEqual({ ok: true, value: { imageUrl: mine('new.webp') } });
        expect(images.removeNames).toHaveBeenCalledWith('u1', ['old.webp']);
    });
});

describe('commitUserDiceImage with a saved style', () => {
    it('never removes the image of the saved style', async () => {
        db.user.findUnique.mockResolvedValue({
            diceStyle: { ...CLASSIC_DICE_STYLE, imageUrl: mine('saved.webp') },
        });
        images.list.mockResolvedValue([
            { name: 'new.webp', createdAt: Date.now() },
            { name: 'saved.webp', createdAt: Date.now() - 60 * 60 * 1000 },
            { name: 'junk.webp', createdAt: Date.now() - 60 * 60 * 1000 },
        ]);

        await commitUserDiceImage('u1', mine('new.webp'));

        expect(images.removeNames).toHaveBeenCalledWith('u1', ['junk.webp']);
    });
});

describe('getCampaignDiceStyles', () => {
    it('returns null for an unknown campaign', async () => {
        db.campaign.findUnique.mockResolvedValue(null);

        expect(await getCampaignDiceStyles('c1')).toBeNull();
    });

    it('includes dmUserId, skips null and corrupt rows', async () => {
        db.campaign.findUnique.mockResolvedValue({ dmUserId: 'dm' });
        db.user.findMany.mockResolvedValue([
            { id: 'dm', diceStyle: null },
            { id: 'p1', diceStyle: CLASSIC_DICE_STYLE },
            { id: 'p2', diceStyle: { bad: true } },
        ]);

        expect(await getCampaignDiceStyles('c1')).toEqual({
            dmUserId: 'dm',
            styles: { p1: CLASSIC_DICE_STYLE },
        });
    });

    it('serves the standard style for a user without customDice', async () => {
        const custom = { ...CLASSIC_DICE_STYLE, imageUrl: mine('a.webp') };

        db.campaign.findUnique.mockResolvedValue({ dmUserId: 'dm' });
        db.user.findMany.mockResolvedValue([
            { id: 'dm', diceStyle: custom },
            { id: 'p1', diceStyle: custom },
            { id: 'p2', diceStyle: CLASSIC_DICE_STYLE },
        ]);
        plans.getUserPlans.mockResolvedValue(
            new Map([
                ['dm', 'hero'],
                ['p1', 'free'],
                ['p2', 'free'],
            ])
        );

        expect(await getCampaignDiceStyles('c1')).toEqual({
            dmUserId: 'dm',
            styles: { dm: custom, p2: CLASSIC_DICE_STYLE },
        });
    });
});
