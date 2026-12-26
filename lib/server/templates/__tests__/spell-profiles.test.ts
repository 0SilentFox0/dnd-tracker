import { describe, expect, it } from 'vitest';

import { BundleInvalidError, emptyBundle, type TemplateDb } from '../bundle';
import { exportSpellProfiles, importSpellProfiles } from '../spell-profiles';
import { createFakeDb } from './fake-db';

import { importBundle } from '@/lib/server/templates/import/bundle';
import { exportCampaign, exportLocalLayer } from '@/lib/server/templates/publish/export-campaign';

const id = (c: string) => 'c' + c.repeat(24);

const [U1, U2, U3] = ['a', 'b', 'd'].map(id);

type Row = Record<string, unknown>;

const doc = (t: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }],
});

const prof = (spellId: string, lore = 'x') => ({
    spellId,
    lore: doc(lore),
    facts: { tags: ['t'], fields: [], text: doc('f') },
    gallery: ['https://a/b.png'],
});

function withProfiles(
    local: Row[],
    release: Row[] = [],
    campaign: Row = {}
) {
    const { db, store } = createFakeDb({
        maxLevel: 20,
        xpMultiplier: 2.5,
        allowPlayerEdit: true,
        friendlyFire: false,
        rules: { system: { key: 'homm' } },
        ...campaign,
    });

    const profiles = [...local];

    const d = db as unknown as Record<string, unknown>;

    d.spellProfile = {
        findMany: async ({
            where,
        }: {
            where: { campaignId: string; spellId: { in: string[] } };
        }) =>
            profiles
                .filter(
                    (r) =>
                        r.campaignId === where.campaignId &&
                        where.spellId.in.includes(r.spellId as string)
                )
                .map(({ campaignId: _c, ...rest }) => ({ ...rest })),
        upsert: async ({
            where,
            create,
            update,
        }: {
            where: { campaignId_spellId: Row };
            create: Row;
            update: Row;
        }) => {
            const k = where.campaignId_spellId;

            const i = profiles.findIndex(
                (r) => r.campaignId === k.campaignId && r.spellId === k.spellId
            );

            if (i >= 0) profiles[i] = { ...profiles[i], ...update };
            else profiles.push(create);
        },
    };
    d.spellProfileRelease = {
        findMany: async ({
            where,
        }: {
            where: { sourceCampaignId: string; spellId: { in: string[] } };
        }) =>
            release.filter(
                (r) =>
                    r.sourceCampaignId === where.sourceCampaignId &&
                    where.spellId.in.includes(r.spellId as string)
            ),
    };

    return { db: db as TemplateDb, store, profiles };
}

describe('exportSpellProfiles', () => {
    it('exports only the requested spells without ids or dates', async () => {
        const { db } = withProfiles([
            { campaignId: 'camp', ...prof(U1) },
            { campaignId: 'camp', ...prof(U2) },
            { campaignId: 'other', ...prof(U1) },
        ]);

        const out = await exportSpellProfiles(db, 'camp', [U1, U3]);

        expect(out).toEqual([prof(U1)]);
    });

    it('returns [] when the db has no profile delegate', async () => {
        const { db } = createFakeDb();

        expect(await exportSpellProfiles(db, 'camp', [U1])).toEqual([]);
    });

    it('includes the base profile in exportCampaign but not in exportLocalLayer', async () => {
        const { db, store } = withProfiles(
            [],
            [
                {
                    sourceCampaignId: 'src',
                    ...prof(U1, 'base'),
                    validFrom: 1,
                    validTo: null,
                },
            ],
            { baseSourceId: 'src', baseVersion: 3 }
        );

        store.get('spell')!.push({ id: U1, name: 'Orc', campaignId: 'camp' });

        const full = await exportCampaign(db, 'camp');

        expect(full.spellProfiles).toEqual([prof(U1, 'base')]);

        const { bundle } = await exportLocalLayer(db, 'camp');

        expect(bundle.spellProfiles).toBeUndefined();
    });
});

describe('importSpellProfiles', () => {
    it('maps spell ids and upserts with version 1', async () => {
        const { db, profiles } = withProfiles([]);

        await importSpellProfiles(db, [prof(U1)], 'camp', () => U2);
        await importSpellProfiles(db, [prof(U1, 'new')], 'camp', () => U2);

        expect(profiles).toHaveLength(1);
        expect(profiles[0]).toMatchObject({
            campaignId: 'camp',
            spellId: U2,
            version: 1,
            lore: doc('new'),
        });
    });

    it('importBundle writes profiles only for bundled spells', async () => {
        const { db, profiles } = withProfiles([]);

        const b = emptyBundle();

        b.spells.push({ id: U1, name: 'Orc' });
        b.spellProfiles = [prof(U1), prof(U3)];

        const { idMap } = await importBundle(db, b, 'camp');

        expect(profiles.map((p) => p.spellId)).toEqual([idMap.get(U1)]);
    });
});

describe('bundle schema', () => {
    it('accepts a bundle without spellProfiles', async () => {
        const { db } = withProfiles([]);

        await expect(
            importBundle(db, emptyBundle(), 'camp')
        ).resolves.toBeDefined();
    });

    it('rejects an invalid spellId', async () => {
        const { db } = withProfiles([]);

        const b = emptyBundle();

        b.spellProfiles = [{ ...prof(U1), spellId: 'nope' }];

        await expect(importBundle(db, b, 'camp')).rejects.toBeInstanceOf(
            BundleInvalidError
        );
    });
});
