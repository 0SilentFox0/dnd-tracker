import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { HELP_ARTICLES } from '@/lib/onboarding/help';
import generated from '@/lib/onboarding/help/shots.generated.json';
import { AWAITING_ARTICLE, SHOTS } from '@/scripts/help/shot-defs';

const DIR = path.join(process.cwd(), 'public', 'help-shots');

const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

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
        expect(ids).toEqual([...used, ...AWAITING_ARTICLE].sort());
    });

    it('has a file and metadata for every def, and no orphans', () => {
        // `.webp` sorts differently from the bare ids
        expect([...files].sort()).toEqual(ids.map((id) => `${id}.webp`).sort());
        expect(Object.keys(generated).sort()).toEqual(ids);
    });

    it('keeps all the files within 20 MB', () => {
        const total = files.reduce(
            (sum, file) => sum + statSync(path.join(DIR, file)).size,
            0
        );

        expect(total).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
    });

    it('has unique ids and opens only screens that are safe to publish', () => {
        expect(new Set(ids).size).toBe(ids.length);

        for (const shot of SHOTS)
            expect(shot.path, shot.id).toMatch(
                /^\/(campaigns(\/\{id\}(\/.*)?)?|settings\/(ai|dice))$/
            );
    });
});
