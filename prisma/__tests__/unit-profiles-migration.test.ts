import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { isLayered } from '@/lib/db/layer/config';

const sql = readFileSync(
    path.resolve(
        __dirname,
        '../migrations/20270104000000_unit_profiles/migration.sql'
    ),
    'utf8'
);

describe('unit profiles migration', () => {
    it('is expand-only', () => {
        expect(sql).not.toMatch(/DROP\s|RENAME|DELETE\s+FROM/i);
        expect(sql).not.toMatch(/ALTER TABLE "units"/);
    });

    it('enables RLS on both tables', () => {
        for (const table of ['unit_profiles', 'unit_profiles_base']) {
            expect(sql).toMatch(`CREATE TABLE "${table}"`);
            expect(sql).toMatch(
                `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`
            );
        }
    });

    it('is unique per campaign and unit, with a single FK to campaigns', () => {
        expect(sql).toMatch(
            /CREATE UNIQUE INDEX "unit_profiles_campaignId_unitId_key" ON "unit_profiles"\("campaignId", "unitId"\)/
        );
        expect(sql.match(/FOREIGN KEY/g)).toHaveLength(1);
        expect(sql).toMatch(
            /FOREIGN KEY \("campaignId"\) REFERENCES "campaigns"\("id"\) ON DELETE CASCADE/
        );
    });

    it('does not make UnitProfile a layered model', () => {
        expect(isLayered('UnitProfile')).toBe(false);
    });
});
