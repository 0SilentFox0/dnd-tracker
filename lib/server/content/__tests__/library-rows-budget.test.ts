import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { gzipSync } from 'zlib';

import { abilitySummary } from '@/lib/utils/abilities/summary';
import { artifactListRow } from '@/lib/utils/artifacts/list-row';
import { spellListRow } from '@/lib/utils/spells/list-row';
import { toUnit } from '@/lib/utils/units/to-unit';
import { unitListRow } from '@/lib/utils/units/view/list-row';
import type { Spell } from '@/types/content/spells';

const template = (file: string): Record<string, unknown>[] =>
    JSON.parse(
        readFileSync(join(process.cwd(), 'data/templates/srd-5.2', file), 'utf8')
    );

const id = (kind: string, i: number) =>
    `${kind}-${String(i).padStart(6, '0')}-4f1c-9a2b-000000000000`;

const image = (kind: string, i: number) =>
    `https://example.supabase.co/storage/v1/object/public/icons/${kind}/${id(kind, i)}.webp`;

const SPELLS = template('spells.json')
    .slice(0, 400)
    .map((row, i) => ({
        raceModifiers: [],
        fx: null,
        appearanceDescription: null,
        ...row,
        id: id('spell', i),
        campaignId: id('campaign', 0),
        groupId: id('group', 0),
        icon: image('spell', i),
        spellGroup: {
            id: id('group', 0),
            campaignId: id('campaign', 0),
            name: String(row.groupId),
            color: null,
            icon: null,
        },
    })) as unknown as Spell[];

const UNITS = template('units.json')
    .slice(0, 200)
    .map((row, i) =>
        toUnit({
            knownSpells: [],
            immunities: [],
            characteristics: null,
            raceId: null,
            ...row,
            id: id('unit', i),
            campaignId: id('campaign', 0),
            avatar: image('unit', i),
        } as unknown as Parameters<typeof toUnit>[0])
    );

const ARTIFACTS = template('artifacts.json').map((row, i) => ({
    id: id('artifact', i),
    name: String(row.name),
    slot: String(row.slot),
    icon: image('artifact', i),
    setId: null,
    rarity: String(row.rarity),
    description: String(row.description ?? ''),
    artifactSet: null,
    abilitySummary: abilitySummary('artifact', {
        id: id('artifact', i),
        abilities: row.abilities,
    }),
}));

const size = (rows: unknown) => {
    const json = JSON.stringify(rows);

    return { raw: Buffer.byteLength(json), gzip: gzipSync(json).length };
};

const KB = 1024;

describe('library rows stay light', () => {
    it('has the library the budgets are written for', () => {
        expect([SPELLS.length, UNITS.length]).toEqual([400, 200]);
    });

    it('400 spells', () => {
        const full = size(SPELLS);

        const rows = size(SPELLS.map(spellListRow));

        expect(rows.raw).toBeLessThan(360 * KB);
        expect(rows.gzip).toBeLessThan(36 * KB);
        expect(rows.gzip).toBeLessThan(full.gzip / 3);
    });

    it('333 artifacts', () => {
        const rows = size(ARTIFACTS.map(artifactListRow));

        expect(ARTIFACTS).toHaveLength(333);
        expect(rows.raw).toBeLessThan(310 * KB);
        expect(rows.gzip).toBeLessThan(49 * KB);
        expect(rows.gzip).toBeLessThan(size(ARTIFACTS).gzip * 0.8);
    });

    it('200 units', () => {
        const rows = size(UNITS.map(unitListRow));

        // the card shows every trait, so the traits are most of a row
        expect(rows.raw).toBeLessThan(285 * KB);
        expect(rows.gzip).toBeLessThan(21 * KB);
    });
});
