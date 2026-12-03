import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const BARREL = path.resolve(__dirname, '../utils/battle/grid/index.ts');

describe('grid barrel', () => {
    it('does not re-export the interaction module', () => {
        const src = fs.readFileSync(BARREL, 'utf8');

        expect(src).not.toMatch(/\bfrom\s+['"][^'"]*interaction(\/[^'"]*)?['"]/);
        expect(src).not.toMatch(/battle\/interaction/);
    });
});
