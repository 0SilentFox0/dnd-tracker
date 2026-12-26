import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOTS = ['lib/server', 'systems'];

const sources = ROOTS.flatMap((root) =>
    readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.ts$/.test(f) && !f.includes('__tests__'))
        .map((f) => path.join(root, f))
);

const DEFINITIONS = 'lib/server/characters/battle-lock.ts';

describe('a write of a hero sheet and a battle start', () => {
    // Asked outside the transaction that holds the row lock, a battle may start in between
    it('whoever asks about an active battle asks on the transaction of the write', () => {
        const outside = sources.filter((f) => {
            if (f === DEFINITIONS) return false;

            const asks = [
                ...readFileSync(f, 'utf8').matchAll(
                    /assertNotInActiveBattle\(([^;]*?)\);/g
                ),
            ];

            return (
                asks.length > 0 &&
                !asks.some(([, args]) => /\b(tx|db),?\s*$/.test(args))
            );
        });

        expect(outside).toEqual([]);
    });
});
