import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT } from './helpers/static-graph';

const CAMPAIGN_DIR = path.join(ROOT, 'app/(app)/campaigns/[id]');

const walk = (dir: string): string[] =>
    fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((e) =>
            e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
        );

const hasLoadingUpTo = (dir: string): boolean => {
    for (let d = dir; d.startsWith(CAMPAIGN_DIR); d = path.dirname(d)) {
        if (fs.existsSync(path.join(d, 'loading.tsx'))) return true;
    }

    return false;
};

describe('route loading coverage', () => {
    it('every page under campaigns/[id] has a loading.tsx in itself or an ancestor below [id]', () => {
        const uncovered = walk(CAMPAIGN_DIR)
            .filter((f) => path.basename(f) === 'page.tsx')
            .map((f) => path.dirname(f))
            .filter((dir) => !hasLoadingUpTo(dir))
            .map((dir) => path.relative(CAMPAIGN_DIR, dir) || '.');

        expect(uncovered).toEqual([]);
    });
});
