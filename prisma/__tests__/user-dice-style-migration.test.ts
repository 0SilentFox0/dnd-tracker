import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
    path.resolve(
        __dirname,
        '../migrations/20270106000000_user_dice_style/migration.sql'
    ),
    'utf8'
);

describe('user dice style migration', () => {
    it('only adds the nullable column', () => {
        const statements = sql
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean);

        expect(statements).toEqual([
            'ALTER TABLE "users" ADD COLUMN "dice_style" JSONB',
        ]);
        expect(sql).not.toMatch(/DROP|ALTER COLUMN/i);
    });
});
