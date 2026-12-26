import { describe, expect, it } from 'vitest';

import { listPackKeys, readPack } from '../lib/pack';

import '@/lib/test/install-systems';
import { assertAbilitiesFit } from '@/lib/server/content/traits-guard';
import { isRecord } from '@/lib/utils/common/records/is-record';

const owners = (row: Record<string, unknown>) =>
    [
        ...(Array.isArray(row.abilities) ? row.abilities : []),
        ...(row.spellEffects || row.resolution || row.targeting ? [row] : []),
    ].map((owner) => ({
        ...owner,
        effects: owner.effects ?? owner.spellEffects ?? [],
    }));

describe('shipped packs pass the check of a write', () => {
    it.each(listPackKeys())('%s', (key) => {
        const { rules, rows } = readPack(key);

        const refused = Object.entries(rows).flatMap(([kind, list]) =>
            list.filter(isRecord).flatMap((row) => {
                try {
                    assertAbilitiesFit(rules.system, owners(row));

                    return [];
                } catch (error) {
                    return [`${kind}/${row.slug}: ${(error as Error).message}`];
                }
            })
        );

        expect(refused).toEqual([]);
    });

    it('reads the abilities and the spells of a base without saves', () => {
        const { rows } = readPack('grim-d100');

        const read = (kind: 'units' | 'spells') =>
            (rows[kind] ?? []).flatMap(owners).length;

        expect(read('units')).toBeGreaterThan(50);
        expect(read('spells')).toBeGreaterThan(200);
    });
});
