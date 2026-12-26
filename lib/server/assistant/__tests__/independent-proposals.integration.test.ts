import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

import { prisma } from '@/lib/db';
import { assistantCatalog } from '@/lib/server/assistant/catalog';
import { createAssistantExecutor } from '@/lib/server/assistant/execution/execute';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const database = vi.hoisted(() => ({
    client: undefined as PrismaClient | undefined,
}));

vi.mock('@/lib/db', async () => {
    const { createScopedDatabase } = await import(
        '@/lib/server/content/write-context'
    );

    const base = new Proxy({} as PrismaClient, {
        get(_target, key) {
            if (!database.client) throw new Error('FIXTURE_DATABASE_NOT_READY');

            const value = Reflect.get(database.client, key);

            return typeof value === 'function'
                ? value.bind(database.client)
                : value;
        },
    });

    return { prisma: createScopedDatabase(base) };
});

const databaseUrl = singleConnectionDatabaseUrl('DATABASE_URL');

const db = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    log: [],
});

database.client = db;

const marker = `independent-${randomUUID()}`;

let campaignId: string;

let threadId: string;

const actor = () =>
    ({
        campaignId,
        userId: marker,
        isDM: true,
        via: 'session',
        scopes: null,
    }) as const;

const caller = (): AssistantCaller => ({
    actor: actor(),
    channel: 'chat',
    tokenId: null,
    threadId,
    locale: 'uk' as const,
});

const executor = createAssistantExecutor({
    db,
    catalog: assistantCatalog,
    effects: {
        invalidate: async () => {},
        publish: async () => {},
        'media-cleanup': async () => {},
        'world-changed': async () => {},
        'world-delete': async () => {},
    },
});

type Proposal = readonly [actionId: string, input: unknown];

async function propose([actionId, input]: Proposal) {
    const result = await executor.dispatchAction(caller(), {
        actionId,
        input,
        requestId: randomUUID(),
    });

    if (result.kind !== 'pending') throw new Error('EXPECTED_PENDING');

    return result.intent.id;
}

const confirm = (id: string) =>
    executor.confirmIntent(actor(), id).then(
        (receipt) => receipt.status,
        (error: { status?: number }) => error.status
    );

const statusOf = async (id: string) =>
    (await db.assistantIntent.findUniqueOrThrow({ where: { id } })).status;

const hero = (data: Record<string, unknown> = {}) =>
    db.character.create({
        data: {
            campaignId,
            controlledBy: marker,
            type: 'hero',
            name: `hero-${randomUUID()}`,
            class: '',
            race: '',
            ...data,
        },
    });

const unit = (data: Record<string, unknown> = {}) =>
    db.unit.create({
        data: { campaignId, name: `unit-${randomUUID()}`, ...data },
    });

const spell = () =>
    db.spell.create({
        data: {
            campaignId,
            name: `spell-${randomUUID()}`,
            type: 'damage',
            damageType: 'fire',
        },
    });

const page = (title = 'Page') =>
    db.scenarioPage.create({
        data: {
            campaignId,
            kind: 'scene',
            title,
            content: { legend: [], sections: [] },
        },
    });

/** Every order of confirmation, last to first included, writes all of them. */
async function allApply(proposals: Proposal[]) {
    for (const order of [
        (ids: string[]) => ids,
        (ids: string[]) => ids.toReversed(),
    ]) {
        const ids: string[] = [];

        for (const proposal of proposals) ids.push(await propose(proposal));

        const results: unknown[] = [];

        for (const id of order(ids)) results.push(await confirm(id));

        expect(results).toEqual(proposals.map(() => 'applied'));
    }
}

async function goesStale(proposal: Proposal, change: () => Promise<unknown>) {
    const id = await propose(proposal);

    await change();
    expect(await confirm(id)).toBe(409);
    expect(await statusOf(id)).toBe('stale');
    expect(await db.assistantReceipt.count({ where: { intentId: id } })).toBe(
        0
    );
}

describe.skipIf(!isLocalDevDatabaseEnv())(
    'proposals that do not touch each other',
    () => {
        beforeAll(async () => {
            await db.user.create({
                data: {
                    id: marker,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                },
            });

            const campaign = await db.campaign.create({
                data: {
                    name: marker,
                    dmUserId: marker,
                    inviteCode: randomUUID(),
                    rules: { system: { key: 'homm' } },
                    members: { create: { userId: marker, role: 'dm' } },
                },
            });

            campaignId = campaign.id;
            threadId = (
                await db.aiThread.create({
                    data: {
                        campaignId,
                        userId: marker,
                        title: marker,
                        mode: 'scenario',
                        provider: 'anthropic',
                        model: 'synthetic',
                        executionMode: 'review',
                    },
                })
            ).id;
        });

        afterAll(async () => {
            await db.assistantReceipt.deleteMany({ where: { userId: marker } });

            if (campaignId)
                await db.campaign.delete({ where: { id: campaignId } });

            await db.user.deleteMany({ where: { id: marker } });
            await db.$disconnect();
            await prisma.$disconnect();
        });

        it('three new units are all confirmed', async () => {
            await allApply(
                ['A', 'B', 'C'].map((name) => [
                    'content.units.create',
                    { data: { name } },
                ])
            );
        });

        it('edits of different units, and a unit deleted beside them', async () => {
            const [a, b, c, d] = await Promise.all([
                unit(),
                unit(),
                unit(),
                unit(),
            ]);

            await allApply([
                ['content.units.update', { id: a.id, patch: { maxHp: 11 } }],
                ['content.units.update', { id: b.id, patch: { maxHp: 12 } }],
            ]);

            const ids = [
                await propose(['content.units.delete', { id: c.id }]),
                await propose(['content.units.delete', { id: d.id }]),
                await propose([
                    'content.units.update',
                    { id: a.id, patch: { maxHp: 13 } },
                ]),
            ];

            for (const id of ids) expect(await confirm(id)).toBe('applied');
        });

        it('a spell and a unit that knows it are edited in any order', async () => {
            const known = await spell();

            const caster = await unit({ knownSpells: [known.id] });

            await allApply([
                [
                    'content.spells.update',
                    { id: known.id, patch: { description: 'new' } },
                ],
                [
                    'content.units.update',
                    { id: caster.id, patch: { maxHp: 9 } },
                ],
            ]);
        });

        it('new feats and an import beside new units', async () => {
            const feat = (name: string): Proposal => [
                'content.feats.create',
                {
                    data: {
                        name: `${name}-${randomUUID()}`,
                        type: 'general',
                        abilities: [],
                    },
                },
            ];

            const ids = [
                await propose(feat('first')),
                await propose(feat('second')),
                await propose([
                    'content.import',
                    { kind: 'units', body: { rows: [{ name: 'Imported' }] } },
                ]),
                await propose(['content.units.create', { data: { name: 'D' } }]),
                await propose([
                    'rules.update',
                    { body: { items: { enabled: true } } },
                ]),
            ];

            for (const id of ids) expect(await confirm(id)).toBe('applied');
        });

        it('a unit is confirmed after a hero was created and changed', async () => {
            const id = await propose([
                'content.units.create',
                { data: { name: 'After hero' } },
            ]);

            const row = await hero();

            await db.character.update({
                where: { id: row.id },
                data: { name: 'Renamed' },
            });
            expect(await confirm(id)).toBe('applied');
        });

        it('scenario pages are created and edited in any order', async () => {
            const [a, b] = await Promise.all([page('A'), page('B')]);

            await allApply([
                ['scenario.create', { data: { title: 'One', kind: 'scene' } }],
                ['scenario.create', { data: { title: 'Two', kind: 'scene' } }],
            ]);
            await allApply([
                ['scenario.meta', { id: a.id, patch: { subtitle: 'a' } }],
                ['scenario.meta', { id: b.id, patch: { subtitle: 'b' } }],
                ['content.units.create', { data: { name: 'Between' } }],
            ]);
        });

        it('heroes, slide decks and map markers do not hold each other', async () => {
            const newHero = (name: string): Proposal => [
                'characters.create',
                {
                    name,
                    type: 'npc_hero',
                    controlledBy: '',
                    race: 'Human',
                    class: 'Hero',
                },
            ];

            const map = await db.worldMap.create({
                data: {
                    campaignId,
                    name: 'Map',
                    imageUrl: '/map.webp',
                    width: 100,
                    height: 100,
                },
            });

            const marker = (name: string): Proposal => [
                'world.markers.create',
                { mapId: map.id, kind: 'point', x: 0.2, y: 0.2, name },
            ];

            await allApply([
                newHero('First'),
                newHero('Second'),
                ['content.spell-groups.create', { data: { name: 'School' } }],
                ['show.decks.create', { body: { title: 'One' } }],
                ['show.decks.create', { body: { title: 'Two' } }],
                marker('Lair'),
                marker('Camp'),
            ]);
        });

        it('a hero edit goes stale with the content the hero stands on', async () => {
            const race = await db.race.create({
                data: { campaignId, name: `Race-${randomUUID()}`, color: '#fff' },
            });

            const target = await hero({ race: race.name.toUpperCase() });

            await goesStale(
                [
                    'characters.patch',
                    { characterId: target.id, name: 'Renamed' },
                ],
                () =>
                    db.race.update({
                        where: { id: race.id },
                        data: { icon: 'star' },
                    })
            );
        });

        it('an edit over a row somebody changed meanwhile is refused', async () => {
            const row = await unit();

            await goesStale(
                ['content.units.update', { id: row.id, patch: { maxHp: 5 } }],
                () =>
                    db.unit.update({
                        where: { id: row.id },
                        data: { armorClass: 17 },
                    })
            );
            expect(
                await db.unit.findUniqueOrThrow({ where: { id: row.id } })
            ).toMatchObject({ armorClass: 17, maxHp: row.maxHp });

            const own = await page();

            await goesStale(
                ['scenario.meta', { id: own.id, patch: { subtitle: 'x' } }],
                () =>
                    db.scenarioPage.update({
                        where: { id: own.id },
                        data: { title: 'Other' },
                    })
            );
        });

        it('a second edit of the same row is refused after the first', async () => {
            const row = await unit();

            const [first, second] = [
                await propose([
                    'content.units.update',
                    { id: row.id, patch: { maxHp: 21 } },
                ]),
                await propose([
                    'content.units.update',
                    { id: row.id, patch: { maxHp: 22 } },
                ]),
            ];

            expect(await confirm(first)).toBe('applied');
            expect(await confirm(second)).toBe(409);
            expect(await statusOf(second)).toBe('stale');
        });

        it('a write goes stale with the row its body names', async () => {
            const known = await spell();

            await goesStale(
                [
                    'content.units.create',
                    { data: { name: 'Caster', knownSpells: [known.id] } },
                ],
                () =>
                    db.spell.update({
                        where: { id: known.id },
                        data: { level: 9 },
                    })
            );

            const target = await hero();

            await goesStale(
                [
                    'scenario.create',
                    {
                        data: {
                            title: 'Hero',
                            kind: 'hero',
                            characterId: target.id,
                        },
                    },
                ],
                () => db.character.delete({ where: { id: target.id } })
            );
        });

        it('a deletion goes stale when somebody starts to use the row', async () => {
            const known = await spell();

            await goesStale(
                ['content.spells.delete', { id: known.id }],
                () => unit({ knownSpells: [known.id] })
            );

            const picked = await spell();

            await goesStale(
                ['content.spells.delete', { id: picked.id }],
                () => hero({ knownSpells: [picked.id] })
            );
        });

        it('a change of the rule system still depends on the whole content', async () => {
            await goesStale(
                ['rules.update', { body: { system: { modules: [] } } }],
                () => unit()
            );
        });

        it('an import over a row changed meanwhile is refused', async () => {
            const row = await unit();

            await goesStale(
                [
                    'content.import',
                    {
                        kind: 'units',
                        body: {
                            mode: 'update',
                            rows: [{ name: row.name, maxHp: 44 }],
                        },
                    },
                ],
                () =>
                    db.unit.update({
                        where: { id: row.id },
                        data: { armorClass: 18 },
                    })
            );
        });

        it('a name taken meanwhile is refused with its own words and writes nothing', async () => {
            const name = `feat-${randomUUID()}`;

            const data = { name, type: 'general', abilities: [] };

            const [first, second] = [
                await propose(['content.feats.create', { data }]),
                await propose(['content.feats.create', { data }]),
            ];

            expect(await confirm(first)).toBe('applied');
            await expect(
                executor.confirmIntent(actor(), second)
            ).rejects.toMatchObject({
                status: 409,
                message: 'errors.featNameTaken',
            });
            expect(await db.feat.count({ where: { campaignId, name } })).toBe(1);
        });

        it('a proposal stored with the old digest is refused as stale', async () => {
            const row = await unit();

            const id = await propose([
                'content.units.update',
                { id: row.id, patch: { maxHp: 31 } },
            ]);

            await db.assistantIntent.update({
                where: { id },
                data: {
                    expected: { snapshot: 'old', before: 'old', body: null },
                },
            });
            expect(await confirm(id)).toBe(409);
            expect(await statusOf(id)).toBe('stale');
        });

        it('a double confirm writes once', async () => {
            const id = await propose([
                'content.units.create',
                { data: { name: 'Once' } },
            ]);

            expect(await Promise.all([confirm(id), confirm(id)])).toEqual([
                'applied',
                'applied',
            ]);
            expect(
                await db.unit.count({ where: { campaignId, name: 'Once' } })
            ).toBe(1);
        });
    }
);
