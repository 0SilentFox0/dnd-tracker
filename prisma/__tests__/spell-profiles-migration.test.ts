import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { isLayered } from '@/lib/db/layer/config';

const sql = readFileSync(
    path.resolve(
        __dirname,
        '../migrations/20270105000000_spell_profiles/migration.sql'
    ),
    'utf8'
);

describe('spell profiles migration', () => {
    it('is expand-only', () => {
        expect(sql).not.toMatch(/DROP\s|RENAME|DELETE\s+FROM/i);
        expect(sql).not.toMatch(/ALTER TABLE "spells"/);
    });

    it('enables RLS on both tables', () => {
        for (const table of ['spell_profiles', 'spell_profiles_base']) {
            expect(sql).toMatch(`CREATE TABLE "${table}"`);
            expect(sql).toMatch(
                `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`
            );
        }
    });

    it('is unique per campaign and spell, with a single FK to campaigns', () => {
        expect(sql).toMatch(
            /CREATE UNIQUE INDEX "spell_profiles_campaignId_spellId_key" ON "spell_profiles"\("campaignId", "spellId"\)/
        );
        expect(sql.match(/FOREIGN KEY/g)).toHaveLength(1);
        expect(sql).toMatch(
            /FOREIGN KEY \("campaignId"\) REFERENCES "campaigns"\("id"\) ON DELETE CASCADE/
        );
    });

    it('does not make SpellProfile a layered model', () => {
        expect(isLayered('SpellProfile')).toBe(false);
    });
});
