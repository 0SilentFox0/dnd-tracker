import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { HELP_ARTICLES } from '@/lib/onboarding/help';
import { PENDING_SHOTS, SHOTS } from '@/lib/onboarding/help/shots';
import generated from '@/lib/onboarding/help/shots.generated.json';

const DIR = path.join(process.cwd(), 'public', 'help-shots');

const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

const files = existsSync(DIR) ? readdirSync(DIR) : [];

const used = [
    ...new Set(
        HELP_ARTICLES.flatMap((a) => a.sections)
            .flatMap((s) => s.blocks)
            .flatMap((b) => (b.kind === 'shot' ? [b.id] : []))
    ),
].sort();

const ids = SHOTS.map((shot) => shot.id).sort();

describe('help shots', () => {
    it('defines every shot of an article, and no other', () => {
        expect(ids).toEqual(used);
    });

    it('has a file and metadata for every def, and no orphans', () => {
        expect([...files].sort()).toEqual(ids.map((id) => `${id}.webp`));
        expect(Object.keys(generated).sort()).toEqual(ids);
    });

    it('keeps all the files within 12 MB', () => {
        const total = files.reduce(
            (sum, file) => sum + statSync(path.join(DIR, file)).size,
            0
        );

        expect(total).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
    });

    it('has unique ids and opens only campaign screens', () => {
        const all = [...SHOTS, ...PENDING_SHOTS];

        expect(new Set(all.map((shot) => shot.id)).size).toBe(all.length);

        for (const shot of all)
            expect(shot.path, shot.id).toMatch(/^\/campaigns\/\{id\}\//);
    });
});
