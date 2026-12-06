import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
    path.resolve(
        __dirname,
        '../migrations/20270102000000_world_enemy_pin_page/migration.sql'
    ),
    'utf8'
);

describe('world enemy pin page migration', () => {
    it('is expand-only', () => {
        expect(sql).not.toMatch(/DROP\s+(TABLE|COLUMN)|RENAME|DELETE\s+FROM/i);
    });

    it('adds a unique cascading enemyPinId and relaxes markerId', () => {
        expect(sql).toMatch(/ALTER COLUMN "markerId" DROP NOT NULL/);
        expect(sql).toMatch(/ADD COLUMN "enemyPinId" TEXT;/);
        expect(sql).toMatch(
            /CREATE UNIQUE INDEX "world_location_pages_enemyPinId_key"/
        );
        expect(sql).toMatch(
            /FOREIGN KEY \("enemyPinId"\) REFERENCES "world_enemy_pins"\("id"\) ON DELETE CASCADE/
        );
    });

    it('requires exactly one subject', () => {
        expect(sql).toMatch(
            /CHECK \(\("markerId" IS NOT NULL\)::int \+ \("enemyPinId" IS NOT NULL\)::int = 1\)/
        );
    });
});
