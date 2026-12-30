import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    rules: {} as unknown,
    heroes: [] as Record<string, unknown>[],
    units: [] as Record<string, unknown>[],
    spells: [] as Record<string, unknown>[],
    battles: [] as Record<string, unknown>[],
    calls: [] as { model: string; method: string; args: never }[],
}));

// reads only: a write helper has no method to call here
vi.mock('@/lib/db', () => {
    type Where = Record<string, unknown>;

    const matches = (row: Where, where: Where = {}) =>
        Object.entries(where).every(([key, want]) => {
            if (want && typeof want === 'object') {
                const list = (want as { in?: unknown[] }).in;

                return list ? list.includes(row[key]) : true;
            }

            return row[key] === want;
        });

    const rowsOf = (model: string): Where[] =>
        ({
            character: db.heroes,
            unit: db.units,
            spell: db.spells,
            battleScene: db.battles,
            campaign: [{ id: 'c1', rules: db.rules }],
        })[model] ?? [];

    const prisma = new Proxy(
        {},
        {
            get: (_, model: string) => {
                const read = (method: string) => (args: never) => {
                    db.calls.push({ model, method, args });

                    const where = (args as { where?: Where } | undefined)
                        ?.where;

                    const found = rowsOf(model).filter((row) =>
                        matches(row, where)
                    );

                    if (method === 'findMany') return Promise.resolve(found);

                    if (method === 'count')
                        return Promise.resolve(found.length);

                    return Promise.resolve(found[0] ?? null);
                };

                return {
                    findMany: read('findMany'),
                    findFirst: read('findFirst'),
                    findUnique: read('findUnique'),
                    count: read('count'),
                };
            },
        }
    );

    return { prisma };
});

vi.mock('next/cache', () => ({
    unstable_cache: (load: unknown) => load,
    revalidateTag: () => undefined,
}));

import { buildSimPack } from '../pack';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';

const template = (name: string) =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), 'data/templates/srd-5.2', name),
            'utf8'
        )
    );

const RULES = template('rules.json') as Record<string, unknown>;

const SPELLS = (template('spells.json') as Record<string, unknown>[]).map(
    ({ slug, groupId: _group, ...row }) => ({
        ...row,
        id: slug as string,
        campaignId: 'c1',
    })
);

const UNITS = (template('units.json') as Record<string, unknown>[]).map(
    ({ slug, ...row }) => ({
        raceId: null,
        immunities: [],
        knownSpells: [],
        characteristics: null,
        avatar: null,
        ...row,
        id: slug as string,
        campaignId: 'c1',
    })
) as unknown as (Record<string, unknown> & { id: string; name: string })[];

const hero = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    campaignId: 'c1',
    type: 'player',
    status: 'active',
    controlledBy: 'dm',
    name: id,
    class: 'wizard',
    race: 'human',
    level: 5,
    strength: 10,
    dexterity: 14,
    constitution: 14,
    intelligence: 16,
    wisdom: 12,
    charisma: 10,
    armorClass: 14,
    initiative: 2,
    speed: 30,
    maxHp: 30,
    spellSlots: { '1': { max: 4 }, '2': { max: 3 }, '3': { max: 2 } },
    knownSpells: [SPELLS[0].id],
    immunities: [],
    inventory: null,
    resources: {},
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...extra,
});

const actor = sessionDmActor('c1', 'dm');

const list = (units: { unitId: string; quantity: number }[]) => ({
    rules: {},
    enemies: { from: 'list' as const, units },
});

const two = () => list([{ unitId: UNITS[0].id, quantity: 2 }]);

beforeEach(() => {
    db.rules = RULES;
    db.heroes = [hero('h1')];
    db.units = UNITS.slice(0, 30);
    db.spells = SPELLS;
    db.battles = [];
    db.calls = [];
});

describe('buildSimPack', () => {
    it('refuses a player and a token', async () => {
        await expect(
            buildSimPack({ ...actor, isDM: false }, two())
        ).rejects.toMatchObject({ status: 403 });

        await expect(
            buildSimPack({ ...actor, via: 'token', scopes: [] }, two())
        ).rejects.toMatchObject({ status: 403 });

        expect(db.calls).toEqual([]);
    });

    it('builds both sides with the same ids, and no draft for an empty patch', async () => {
        const plain = await buildSimPack(actor, two());

        expect(plain.draft).toBeNull();
        expect(plain.stored.fighters.map((f) => f.basicInfo.id)).toEqual([
            'hero:h1',
            `unit:${UNITS[0].id}:1`,
            `unit:${UNITS[0].id}:2`,
        ]);
        expect(plain.heroes).toEqual([{ id: 'hero:h1', name: 'h1' }]);
        expect(plain.enemies).toEqual([
            { unitId: UNITS[0].id, name: UNITS[0].name, quantity: 2 },
        ]);
    });

    it('brings a spent hero rested', async () => {
        db.heroes = [
            hero('h1', { resources: { hp: 1, slotsSpent: { '1': 4 } } }),
        ];

        const { stored } = await buildSimPack(actor, two());

        const [fighter] = stored.fighters;

        expect(fighter.combatStats.currentHp).toBe(fighter.combatStats.maxHp);
        expect(fighter.spellcasting.spellSlots['1']).toMatchObject({
            max: 4,
            current: 4,
        });
    });

    it('gives the draft its own reserve of mana', async () => {
        const { stored, draft } = await buildSimPack(actor, {
            ...two(),
            rules: { magicLayers: { payment: 'mana' } },
        });

        expect(draft?.fighters[0].battleData.pools?.[MANA_KEY]).toBeDefined();
        expect(stored.fighters[0].battleData.pools?.[MANA_KEY]).toBeUndefined();
        expect(stored.fighters[0].spellcasting.spellSlots['1'].max).toBe(4);
    });

    it('prepares copies for a draft that pays by them', async () => {
        const { draft } = await buildSimPack(actor, {
            ...two(),
            rules: { magicLayers: { payment: 'copies' } },
        });

        expect(
            Object.keys(draft?.fighters[0].battleData.pools ?? {}).some((key) =>
                key.startsWith('pool:magic:copy:')
            )
        ).toBe(true);
    });

    it('refuses an invalid draft', async () => {
        await expect(
            buildSimPack(actor, {
                ...two(),
                rules: { system: { key: 'wfrp' } },
            })
        ).rejects.toMatchObject({ status: 400 });
    });

    it('reads nothing of another campaign', async () => {
        db.heroes = [hero('foreign', { campaignId: 'c2' })];

        await expect(
            buildSimPack(actor, { ...two(), heroIds: ['foreign'] })
        ).rejects.toMatchObject({ message: API_ERRORS.SIMULATION_NO_HEROES });

        db.heroes = [hero('h1')];
        db.units = [{ ...UNITS[0], campaignId: 'c2' }];

        await expect(buildSimPack(actor, two())).rejects.toMatchObject({
            message: API_ERRORS.SIMULATION_NO_ENEMIES,
        });

        db.battles = [
            { id: 'b1', campaignId: 'c2', status: 'prepared', participants: [] },
        ];

        await expect(
            buildSimPack(actor, {
                rules: {},
                enemies: { from: 'battle', battleId: 'b1' },
            })
        ).rejects.toMatchObject({ status: 404 });
    });

    it('takes only the enemy creatures of a prepared battle', async () => {
        db.battles = [
            {
                id: 'b1',
                campaignId: 'c1',
                status: 'prepared',
                participants: [
                    { id: 'h1', type: 'character', side: 'ally' },
                    { id: UNITS[1].id, type: 'unit', side: 'ally' },
                    {
                        id: UNITS[0].id,
                        type: 'unit',
                        side: 'enemy',
                        quantity: 3,
                    },
                ],
            },
        ];

        const pack = await buildSimPack(actor, {
            rules: {},
            enemies: { from: 'battle', battleId: 'b1' },
        });

        expect(pack.enemies).toMatchObject([
            { unitId: UNITS[0].id, quantity: 3 },
        ]);
    });

    it('leaves the reserve of a prepared battle off the field', async () => {
        const slot = { id: UNITS[0].id, type: 'unit', side: 'enemy' };

        db.battles = [
            {
                id: 'b1',
                campaignId: 'c1',
                status: 'prepared',
                participants: [{ ...slot, quantity: 4, reserved: 2 }],
            },
        ];

        const request = {
            rules: {},
            enemies: { from: 'battle' as const, battleId: 'b1' },
        };

        const pack = await buildSimPack(actor, request);

        expect(pack.stored.fighters.map((f) => f.basicInfo.id)).toEqual([
            'hero:h1',
            `unit:${UNITS[0].id}:1`,
            `unit:${UNITS[0].id}:2`,
        ]);
        expect(pack.enemies).toMatchObject([{ quantity: 2 }]);

        db.battles[0].participants = [{ ...slot, quantity: 2, reserved: 2 }];

        await expect(buildSimPack(actor, request)).rejects.toMatchObject({
            message: API_ERRORS.SIMULATION_NO_ENEMIES,
        });
    });

    it('refuses more than twenty enemies in total', async () => {
        await expect(
            buildSimPack(
                actor,
                list([
                    { unitId: UNITS[0].id, quantity: 11 },
                    { unitId: UNITS[1].id, quantity: 10 },
                ])
            )
        ).rejects.toMatchObject({ status: 400 });
    });

    it('picks the enemies itself and reads the library once', async () => {
        const pack = await buildSimPack(actor, {
            rules: { actions: {} },
            enemies: { from: 'auto' },
        });

        expect(pack.enemies.length).toBeGreaterThan(0);

        const libraryReads = db.calls.filter(
            ({ model, args }) =>
                model === 'unit' && !!(args as { select?: unknown }).select
        );

        expect(libraryReads).toHaveLength(1);
    });

    it('stays under the response limit of the host', async () => {
        const spellsOf = (i: number) =>
            SPELLS.slice(i * 25, i * 25 + 25).map((s) => s.id);

        db.heroes = Array.from({ length: 8 }, (_, i) =>
            hero(`h${i}`, { knownSpells: spellsOf(i) })
        );

        // the heaviest rows of the pack, both sides built
        db.units = [...UNITS]
            .sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)
            .slice(0, 20);

        const pack = await buildSimPack(actor, {
            ...list(db.units.map((u) => ({ unitId: String(u.id), quantity: 1 }))),
            rules: { outOfCombat: { persistResources: false } },
        });

        expect(pack.draft).not.toBeNull();
        expect(Buffer.byteLength(JSON.stringify(pack))).toBeLessThan(
            4 * 1024 * 1024
        );
    });
});
