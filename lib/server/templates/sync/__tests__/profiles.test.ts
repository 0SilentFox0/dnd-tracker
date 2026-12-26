import { beforeEach, describe, expect, it } from 'vitest';

import { writeProfiles } from '../apply/write-profiles';
import { clone, createFakeSyncDb } from './fake-sync-db';
import { id, visible as visibleItems } from './helpers';

import { ContentError } from '@/lib/server/content/errors';
import { clearBundleCache } from '@/lib/server/templates/publish/bundle-cache';
import {
    applySafeSourceChanges,
    applySourceChanges,
} from '@/lib/server/templates/sync/apply';
import { classify } from '@/lib/server/templates/sync/classify';
import { loadSyncContext } from '@/lib/server/templates/sync/context';
import type { SyncRef } from '@/types/campaign/campaigns';

const SRC = 'src',
    TGT = 'tgt';

const UNIT = id('u'),
    UNIT2 = id('v'),
    SPELL = id('s');

const doc = (text: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const profile = (lore: unknown = doc('Old')) => ({
    lore,
    facts: { tags: [], fields: [], text: doc('') },
    gallery: [] as string[],
});

let f: ReturnType<typeof createFakeSyncDb>;

const profiles = (delegate: string, campaignId: string) =>
    f.store.get(delegate)!.filter((r) => r.campaignId === campaignId);

const items = async () =>
    visibleItems(classify(await loadSyncContext(f.db, TGT))).filter(
        (i) => i.scope === 'unitProfiles' || i.scope === 'spellProfiles'
    );

const ref = (i: SyncRef) => ({
    scope: i.scope,
    key: i.key,
    sourceHash: i.sourceHash,
    status: i.status,
});

const setSource = (delegate: string, unitId: string, lore: unknown) => {
    const fk = delegate === 'unitProfile' ? 'unitId' : 'spellId';

    clearBundleCache();

    const row = f.store
        .get(delegate)!
        .find((r) => r.campaignId === SRC && r[fk] === unitId);

    if (row) Object.assign(row, profile(lore));
    else
        f.addRow(delegate, {
            campaignId: SRC,
            [fk]: unitId,
            version: 1,
            ...profile(lore),
        });
};

beforeEach(async () => {
    f = createFakeSyncDb();
    f.addCampaign({ id: SRC, kind: 'template' });
    f.addRow('unit', { id: UNIT, campaignId: SRC, name: 'Archer' });
    f.addRow('spell', { id: SPELL, campaignId: SRC, name: 'Bless' });
});

describe('classifyProfiles', () => {
    it('fresh clone with profiles → no items', async () => {
        setSource('unitProfile', UNIT, doc('Old'));
        await clone(f, SRC, TGT);

        expect(await items()).toEqual([]);
    });

    it('source change against an untouched clone → updated', async () => {
        setSource('unitProfile', UNIT, doc('Old'));
        await clone(f, SRC, TGT);
        setSource('unitProfile', UNIT, doc('New'));

        expect(await items()).toEqual([
            expect.objectContaining({
                scope: 'unitProfiles',
                key: UNIT,
                name: 'Archer',
                status: 'updated',
                changedFields: ['lore'],
            }),
        ]);
    });

    it('empty local profile, no baseline → updated', async () => {
        await clone(f, SRC, TGT);
        setSource('spellProfile', SPELL, doc('Bless lore'));

        expect(await items()).toEqual([
            expect.objectContaining({
                scope: 'spellProfiles',
                status: 'updated',
            }),
        ]);
    });

    it('DM-written profile without baseline → conflict', async () => {
        await clone(f, SRC, TGT);
        setSource('unitProfile', UNIT, doc('Theirs'));

        const local = f.store.get('unit')!.find((r) => r.campaignId === TGT)!;

        f.addRow('unitProfile', {
            campaignId: TGT,
            unitId: local.id,
            version: 3,
            ...profile(doc('Mine')),
        });

        expect(await items()).toEqual([
            expect.objectContaining({ status: 'conflict' }),
        ]);
    });

    it('DM edit alone, source unchanged → none; both changed → conflict', async () => {
        setSource('unitProfile', UNIT, doc('Old'));
        await clone(f, SRC, TGT);

        Object.assign(profiles('unitProfile', TGT)[0], profile(doc('Mine')));

        expect(await items()).toEqual([]);

        setSource('unitProfile', UNIT, doc('Theirs'));

        expect(await items()).toEqual([
            expect.objectContaining({ status: 'conflict' }),
        ]);
    });

    it('no item when the source has no profile or an empty one', async () => {
        setSource('unitProfile', UNIT, doc(''));
        await clone(f, SRC, TGT);

        expect(await items()).toEqual([]);
    });

    it('no item for a unit not linked locally', async () => {
        await clone(f, SRC, TGT);
        f.addRow('unit', { id: UNIT2, campaignId: SRC, name: 'Knight' });
        setSource('unitProfile', UNIT2, doc('Lore'));

        expect(await items()).toEqual([]);
    });

    it('ids inside lore are compared in source space', async () => {
        const lore = (unit: string) => ({
            type: 'doc',
            content: [
                {
                    type: 'paragraph',
                    content: [
                        {
                            type: 'text',
                            text: 'see',
                            marks: [{ type: 'link', attrs: { href: unit } }],
                        },
                    ],
                },
            ],
        });

        setSource('unitProfile', UNIT, lore(UNIT));
        await clone(f, SRC, TGT);

        expect(await items()).toEqual([]);
    });
});

describe('apply profiles', () => {
    const localUnit = () =>
        f.store.get('unit')!.find((r) => r.campaignId === TGT)!;

    const localSpell = () =>
        f.store.get('spell')!.find((r) => r.campaignId === TGT)!;

    it('update increments the version and writes the baseline', async () => {
        setSource('unitProfile', UNIT, doc('Old'));
        await clone(f, SRC, TGT);
        Object.assign(profiles('unitProfile', TGT)[0], { version: 4 });
        setSource('unitProfile', UNIT, doc('New'));

        const [item] = await items();

        await applySourceChanges(f.db, TGT, { apply: [ref(item)], ignore: [] });

        expect(profiles('unitProfile', TGT)).toEqual([
            expect.objectContaining({ lore: doc('New'), version: 5 }),
        ]);
        expect(await items()).toEqual([]);
    });

    it('stale version → 409', async () => {
        setSource('unitProfile', UNIT, doc('Old'));
        await clone(f, SRC, TGT);
        setSource('unitProfile', UNIT, doc('New'));

        const ctx = await loadSyncContext(f.db, TGT);

        const item = classify(ctx).find((i) => i.scope === 'unitProfiles')!;

        Object.assign(profiles('unitProfile', TGT)[0], { version: 9 });

        const err = await writeProfiles(
            f.db,
            ctx,
            new Map([[`unitProfiles:${item.key}`, item]]),
            new Map([[UNIT, localUnit().id as string]])
        ).catch((e) => e);

        expect((err as ContentError).status).toBe(409);
    });

    it('creates the row when none exists', async () => {
        await clone(f, SRC, TGT);
        setSource('unitProfile', UNIT, doc('Fresh'));

        const [item] = await items();

        await applySourceChanges(f.db, TGT, { apply: [ref(item)], ignore: [] });

        expect(profiles('unitProfile', TGT)).toEqual([
            expect.objectContaining({
                unitId: localUnit().id,
                lore: doc('Fresh'),
                version: 1,
            }),
        ]);
    });

    it('a concurrent insert → 409', async () => {
        await clone(f, SRC, TGT);
        setSource('unitProfile', UNIT, doc('Fresh'));

        const ctx = await loadSyncContext(f.db, TGT);

        const [item] = classify(ctx).filter((i) => i.scope === 'unitProfiles');

        f.addRow('unitProfile', {
            campaignId: TGT,
            unitId: localUnit().id,
            version: 1,
            ...profile(doc('Raced')),
        });

        const err = await applySourceChanges(f.db, TGT, {
            apply: [ref(item)],
            ignore: [],
        }).catch((e) => e);

        expect(err).toBeInstanceOf(ContentError);
        expect((err as ContentError).status).toBe(409);
    });

    it('a new unit brings its profile and baseline', async () => {
        await clone(f, SRC, TGT);
        f.addRow('unit', { id: UNIT2, campaignId: SRC, name: 'Knight' });
        setSource('unitProfile', UNIT2, doc('Knight lore'));

        const all = visibleItems(classify(await loadSyncContext(f.db, TGT)));

        const unit = all.find((i) => i.scope === 'units' && i.key === UNIT2)!;

        await applySourceChanges(f.db, TGT, { apply: [ref(unit)], ignore: [] });

        const created = f.store
            .get('unit')!
            .find((r) => r.campaignId === TGT && r.sourceId === UNIT2)!;

        expect(profiles('unitProfile', TGT)).toEqual([
            expect.objectContaining({
                unitId: created.id,
                lore: doc('Knight lore'),
            }),
        ]);

        setSource('unitProfile', UNIT2, doc('Knight lore 2'));

        expect(await items()).toEqual([
            expect.objectContaining({ status: 'updated', key: UNIT2 }),
        ]);
    });

    it('safe apply picks up empty-local profile items', async () => {
        await clone(f, SRC, TGT);
        setSource('spellProfile', SPELL, doc('Lore'));

        await applySafeSourceChanges(f.db, TGT);

        expect(profiles('spellProfile', TGT)).toEqual([
            expect.objectContaining({ lore: doc('Lore') }),
        ]);
    });

    const linkTo = (target: string) => ({
        type: 'doc',
        content: [
            {
                type: 'paragraph',
                content: [
                    {
                        type: 'text',
                        text: 'x',
                        marks: [{ type: 'link', attrs: { href: target } }],
                    },
                ],
            },
        ],
    });

    it('a profile mentioning an unlinked row requires it (explicit apply brings it)', async () => {
        await clone(f, SRC, TGT);
        f.addRow('unit', { id: UNIT2, campaignId: SRC, name: 'Knight' });
        setSource('unitProfile', UNIT, linkTo(UNIT2));

        const [item] = await items();

        expect(item.requires.map((r) => r.key)).toEqual([UNIT2]);

        await applySourceChanges(f.db, TGT, { apply: [ref(item)], ignore: [] });

        expect(profiles('unitProfile', TGT)).toHaveLength(1);
    });

    it('safe apply: an ignored dependency blocks only that profile', async () => {
        await clone(f, SRC, TGT);
        f.addRow('unit', { id: UNIT2, campaignId: SRC, name: 'Knight' });
        setSource('unitProfile', UNIT, linkTo(UNIT2));
        setSource('spellProfile', SPELL, doc('Lore'));

        const ctx = await loadSyncContext(f.db, TGT);

        const knight = classify(ctx).find((i) => i.key === UNIT2)!;

        await applySourceChanges(f.db, TGT, {
            apply: [],
            ignore: [ref(knight)],
        });

        await applySafeSourceChanges(f.db, TGT);

        expect(profiles('unitProfile', TGT)).toEqual([]);
        expect(profiles('spellProfile', TGT)).toHaveLength(1);
    });

    it('a profile that still leaks is skipped with a warning, the rest applies', async () => {
        await clone(f, SRC, TGT);
        f.addRow('unit', { id: UNIT2, campaignId: SRC, name: 'Knight' });
        setSource('unitProfile', UNIT, linkTo(UNIT2));
        setSource('spellProfile', SPELL, doc('Lore'));

        const ctx = await loadSyncContext(f.db, TGT);

        const all = classify(ctx).filter((i) => i.scope.endsWith('Profiles'));

        const unitItem = all.find((i) => i.scope === 'unitProfiles')!;

        const res = await writeProfiles(
            f.db,
            ctx,
            new Map(all.map((i) => [`${i.scope}:${i.key}`, i])),
            new Map([
                [UNIT, localUnit().id as string],
                [SPELL, localSpell().id as string],
            ])
        );

        expect([...res.skipped]).toEqual([`unitProfiles:${unitItem.key}`]);
        expect(res.warnings).toHaveLength(1);
        expect(profiles('unitProfile', TGT)).toEqual([]);
        expect(profiles('spellProfile', TGT)).toHaveLength(1);
    });
});
