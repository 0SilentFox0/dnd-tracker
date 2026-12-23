import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    campaign: { findUnique: vi.fn() },
    race: { count: vi.fn() },
    spell: { count: vi.fn() },
    unit: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/cache/reference-data', () => ({
    getCachedUnits: vi.fn(async () => []),
}));

import '@/lib/server/systems/registry';
import { createUnitSchema, updateUnitSchema } from '@/lib/schemas/units';
import { unitsResource } from '@/lib/server/content/resources/units';
import type { Actor } from '@/lib/utils/api/actor';
import { coerceRecord, recordToCells } from '@/lib/utils/content/import';
import { IMPORT_SPECS } from '@/lib/utils/content/import/fields';
import { flattenStoredColumns } from '@/lib/utils/rules/systems/column-view';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u',
    isDM: true,
    via: 'session',
    scopes: null,
};

const FOREIGN = { zzz: { marks: ['a'] }, wfrpmodule: [1] };

const STORED = {
    ...DEFAULT_CHARACTERISTICS,
    ...FOREIGN,
    ext: { morale: { value: 3 }, wfrpmagic: { sin: 2 } },
};

const update = async (data: object) => {
    await unitsResource.update(
        actor,
        { id: 'u1', knownSpells: [], characteristics: STORED } as never,
        updateUnitSchema.parse(data)
    );

    return db.unit.update.mock.calls[0][0].data.characteristics;
};

const create = async (data: object) => {
    await unitsResource.create(
        actor,
        createUnitSchema.parse({ name: 'Shade', ...data })
    );

    return db.unit.create.mock.calls[0][0].data.characteristics;
};

beforeEach(() => {
    vi.clearAllMocks();
    db.unit.create.mockResolvedValue({ id: 'u1' });
    db.unit.update.mockResolvedValue({ id: 'u1' });
    db.unit.findUnique.mockResolvedValue({ characteristics: STORED });
});

describe('a base that names its own keys (wfrp)', () => {
    beforeEach(() => {
        db.campaign.findUnique.mockResolvedValue({ rules: WFRP_RULES });
    });

    it('an update keeps the stored keys the base does not know', async () => {
        expect(
            await update({
                characteristics: { ...DEFAULT_CHARACTERISTICS, fate: 2 },
            })
        ).toEqual({ ...STORED, fate: 2 });
    });

    it('a morale write beside characteristics keeps them too', async () => {
        expect(
            await update({
                morale: -1,
                characteristics: DEFAULT_CHARACTERISTICS,
            })
        ).toEqual({
            ...STORED,
            ext: { ...STORED.ext, morale: { value: -1 } },
        });
    });

    it('keys of the row win over the stored ones, module by module in ext', async () => {
        expect(
            await update({
                characteristics: {
                    ...DEFAULT_CHARACTERISTICS,
                    zzz: 'new',
                    ext: { wfrpmagic: { sin: 5 }, wfrpcareers: { tier: 1 } },
                },
            })
        ).toEqual({
            ...STORED,
            zzz: 'new',
            ext: {
                morale: { value: 3 },
                wfrpmagic: { sin: 5 },
                wfrpcareers: { tier: 1 },
            },
        });
    });

    it('an own field the save dropped does not come back', async () => {
        db.unit.findUnique.mockResolvedValue({
            characteristics: { ...STORED, talentStats: { fortune: 1 } },
        });

        expect(
            await update({ characteristics: DEFAULT_CHARACTERISTICS })
        ).not.toHaveProperty('talentStats');
    });

    it('a create keeps them, the hero-only corruption stays out', async () => {
        expect(
            await create({
                characteristics: {
                    ...STORED,
                    corruption: { points: 1, mutations: [] },
                },
            })
        ).toEqual({
            ...STORED,
            ext: { ...STORED.ext, morale: { value: 0 } },
        });
    });

    it('an exported file brings them back', async () => {
        const spec = IMPORT_SPECS.units;

        const cells = recordToCells(
            spec,
            flattenStoredColumns({ name: 'Shade', characteristics: STORED }),
            () => undefined,
            'en'
        );

        const { value } = coerceRecord(
            Object.fromEntries(spec.fields.map((f, i) => [f.key, cells[i]])),
            spec.fields
        );

        expect(await create({ ...value, morale: 3 })).toEqual(STORED);
    });
});

describe('a base whose modules keep state in ext only (dnd5e)', () => {
    const ext = { morale: { value: 1 }, addon: { charges: 2 } };

    beforeEach(() => {
        db.campaign.findUnique.mockResolvedValue({
            rules: { system: { key: 'dnd5e' } },
        });
        db.unit.findUnique.mockResolvedValue({
            characteristics: { strength: 14, zzz: 1, ext },
        });
    });

    it('a create takes ext of the row and nothing else it does not know', async () => {
        const stored = await create({
            strength: 14,
            characteristics: { base: { ws: 40 }, ext },
        });

        expect(stored).toMatchObject({
            strength: 14,
            ext: { addon: { charges: 2 } },
        });
        expect(stored).not.toHaveProperty('base');
    });

    it('an update merges ext of the row into the stored one', async () => {
        expect(
            await update({
                strength: 16,
                characteristics: { ext: { other: { a: 1 } } },
            })
        ).toEqual({
            strength: 16,
            zzz: 1,
            ext: { ...ext, other: { a: 1 } },
        });
    });

    it('also when the update holds no statblock column', async () => {
        expect(
            await update({ characteristics: { ext: { addon: { charges: 1 } } } })
        ).toEqual({
            strength: 14,
            zzz: 1,
            ext: { ...ext, addon: { charges: 1 } },
        });
    });
});
