import { describe, expect, it, vi } from 'vitest';

import {
    demoBundleOf,
    referenceClosure,
    removeUserCreatedRows,
} from '../libraries';

import spells from '@/data/templates/srd-5.2/spells.json';
import units from '@/data/templates/srd-5.2/units.json';
import type { Bundle } from '@/lib/server/templates/bundle';

describe('removeUserCreatedRows', () => {
    it('deletes characters outside the seeded set and all battle maps', async () => {
        const tx = {
            character: { deleteMany: vi.fn() },
            battleMap: { deleteMany: vi.fn() },
        };

        await removeUserCreatedRows(tx as never, 'c1', ['h1', 'h2']);

        expect(tx.character.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1', id: { notIn: ['h1', 'h2'] } },
        });
        expect(tx.battleMap.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
        });
    });
});

describe('referenceClosure', () => {
    const spells = [
        { id: 'a', name: 'Shield', spellEffects: [{ spellIds: ['b'] }] },
        { id: 'b', name: 'Shield effect', next: 'c' },
        { id: 'c', name: 'Deep' },
        { id: 'd', name: 'Unrelated' },
    ];

    it('adds spells referenced transitively and leaves the rest out', () => {
        expect(referenceClosure(spells, new Set(['a']))).toEqual(
            new Set(['a', 'b', 'c'])
        );
    });

    it('keeps seed ids missing from the list and ignores non-spell strings', () => {
        expect(referenceClosure(spells, new Set(['d', 'x']))).toEqual(
            new Set(['d', 'x'])
        );
    });
});

describe('demoBundleOf', () => {
    const slugOfSpell = new Map(spells.map((s) => [s.name, s.slug]));

    // a template row in the database holds ids where the pack row holds a slug or a name
    const source = {
        units: units.map((row) => ({
            ...row,
            id: row.slug,
            spellcasting: {
                spells: (row.spellcasting?.spells ?? []).map((spell) => ({
                    spellId: slugOfSpell.get(spell.spellId),
                })),
            },
        })),
        spells: spells.map((row) => ({ ...row, id: row.slug })),
        races: [],
        artifacts: [{ id: 'a1' }],
        unitProfiles: units.map(({ slug }) => ({ unitId: slug })),
        spellProfiles: spells.map(({ slug }) => ({ spellId: slug })),
    } as unknown as Bundle;

    const bundle = demoBundleOf(source, [
        { ownedTables: ['artifacts'], reset: vi.fn(), seed: vi.fn() },
    ]);

    const idsOf = (rows: readonly unknown[]) =>
        (rows as { id: string }[]).map(({ id }) => id);

    it('takes the creatures of the battles and the ones their spells summon', () => {
        expect(idsOf(bundle.units)).toEqual(
            expect.arrayContaining([
                'srd-2024_scout',
                'srd-2024_lich',
                'srd-2024_zombie',
            ])
        );
        expect(bundle.units.length).toBeLessThan(20);
    });

    it('carries profiles only of the rows it takes', () => {
        expect(bundle.unitProfiles?.map((p) => p.unitId).sort()).toEqual(
            idsOf(bundle.units).sort()
        );
        expect(bundle.spellProfiles?.map((p) => p.spellId).sort()).toEqual(
            idsOf(bundle.spells).sort()
        );
    });

    it('leaves the tables of the modules empty', () =>
        expect(bundle.artifacts).toEqual([]));
});
