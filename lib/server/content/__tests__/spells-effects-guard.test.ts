import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const db = vi.hoisted(() => ({
    spell: { create: vi.fn(), update: vi.fn() },
    campaign: { findUnique: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/cache/reference-data', () => ({
    getCachedSpells: vi.fn(async () => []),
}));
vi.mock('@/lib/server/campaigns/campaign-refs', () => ({
    assertCampaignRefs: vi.fn(),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { spellsResource } from '@/lib/server/content/resources/spells';
import type { Actor } from '@/lib/utils/api/access/actor';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u',
    isDM: true,
    via: 'session',
    scopes: null,
};

const stabilize = { kind: 'stabilize', target: 'self' };

const bare = { rules: { system: { key: 'dnd5e' } } };

const noModules = { rules: { system: { key: 'd20' } } };

describe('spell effects follow the campaign composition', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        db.campaign.findUnique.mockResolvedValue(noModules);
    });

    it('create rejects an effect owned by an inactive module with 422', async () => {
        await expect(
            spellsResource.create(actor, { spellEffects: [stabilize] } as never)
        ).rejects.toMatchObject({
            message: API_ERRORS.EFFECT_OUTSIDE_COMPOSITION,
            status: 422,
        });
        expect(db.spell.create).not.toHaveBeenCalled();
    });

    it('update rejects a new foreign effect but keeps one the row already has', async () => {
        const existing = { id: 's1', spellEffects: [stabilize] } as never;

        await expect(
            spellsResource.update(
                actor,
                { id: 's1', spellEffects: [] } as never,
                {
                    spellEffects: [stabilize],
                } as never
            )
        ).rejects.toMatchObject({ status: 422 });

        await spellsResource.update(actor, existing, {
            spellEffects: [stabilize],
        } as never);
        expect(db.spell.update).toHaveBeenCalledTimes(1);
    });
});

describe('a spell with a save in a base without saves', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        db.campaign.findUnique.mockResolvedValue({ rules: WFRP_RULES });
    });

    // the system is remembered per actor object
    const wfrp = { ...actor };

    const heal = { kind: 'heal', amount: 1 };

    const resolution = {
        kind: 'save',
        ability: 'dexterity',
        onSuccess: 'half',
    };

    const targeting = {
        kind: 'template',
        zone: { onEnter: { save: { ability: 'dexterity' }, effects: [heal] } },
    };

    const refused = { message: API_ERRORS.SAVES_UNSUPPORTED, status: 422 };

    it('create refuses the check and the trigger of a zone', async () => {
        for (const part of [{ resolution }, { targeting }])
            await expect(
                spellsResource.create(wfrp, {
                    spellEffects: [heal],
                    ...part,
                } as never)
            ).rejects.toMatchObject(refused);

        expect(db.spell.create).not.toHaveBeenCalled();
    });

    it('update refuses a new check, takes the stored one unchanged', async () => {
        const update = (existing: object) =>
            spellsResource.update(
                wfrp,
                { id: 's1', spellEffects: [heal], ...existing } as never,
                { resolution, spellEffects: [heal] } as never
            );

        await expect(
            update({ resolution: { kind: 'auto' } })
        ).rejects.toMatchObject(refused);
        expect(db.spell.update).not.toHaveBeenCalled();

        await update({ resolution });
        await update({ resolution, spellEffects: null });
        expect(db.spell.update).toHaveBeenCalledTimes(2);
    });
});

describe('utility-only kinds on partial update', () => {
    beforeEach(() => vi.clearAllMocks());

    const sheet = { kind: 'sheetEffect', durationMinutes: 10 };

    it('rejects a sheetEffect added to a native spell', async () => {
        db.campaign.findUnique.mockResolvedValue(bare);

        await expect(
            spellsResource.update(
                actor,
                {
                    id: 's1',
                    executionMode: 'native',
                    spellEffects: [],
                } as never,
                { spellEffects: [sheet] } as never
            )
        ).rejects.toMatchObject({ status: 422 });
        expect(db.spell.update).not.toHaveBeenCalled();
    });

    it('rejects switching a utility spell with stored sheet effects to native', async () => {
        db.campaign.findUnique.mockResolvedValue(bare);

        await expect(
            spellsResource.update(
                actor,
                {
                    id: 's1',
                    executionMode: 'utility',
                    spellEffects: [sheet],
                } as never,
                { executionMode: 'native' } as never
            )
        ).rejects.toMatchObject({ status: 422 });
        expect(db.spell.update).not.toHaveBeenCalled();
    });
});
