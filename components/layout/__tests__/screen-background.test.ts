import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { screenBackgroundFor } from '@/components/layout/screen-background';

const root = process.cwd();

const css = readFileSync(path.join(root, 'app/globals.css'), 'utf8');

describe('shared background', () => {
    it('paints the picture under both palettes, parchment with sepia', () => {
        expect(css).toMatch(
            /html\[data-palette\] body::after[\s\S]*?url\("\/bg\/citadel-1672\.webp"\)/
        );
        expect(css).toMatch(
            /html\[data-palette="parchment"\] body::after[^}]*sepia\(/
        );
        expect(css).toMatch(
            /\(max-width: 900px\)[\s\S]*?url\("\/bg\/citadel-960\.webp"\)/
        );
    });

    it('has no per-screen background rules', () => {
        expect(css).not.toContain('data-screen-bg');
    });
});

describe('screenBackgroundFor', () => {
    it.each([
        ['/campaigns/1/character', 'character'],
        ['/campaigns/1/battles/2', 'battle'],
        ['/campaigns/1/dm/battles', 'battle'],
        ['/campaigns/1/dm/system/skill-trees', 'skill-tree'],
        ['/campaigns/1/dm/compendium', 'races'],
        ['/campaigns/1/dm/system/main-skills', 'skills'],
        ['/campaigns/1/dm/print/skills', 'skills'],
        ['/campaigns/1/dm/print/spells', 'spells'],
        ['/campaigns/1/dm/artifacts/new', 'artifacts'],
    ])('%s -> %s', (path, name) => {
        expect(screenBackgroundFor(path)).toBe(name);
    });

    it.each([
        '/',
        '/campaigns',
        '/campaigns/1',
        '/campaigns/1/dm/system/artifact-sets',
        '/campaigns/1/dm/print/other',
        '/sign-in',
    ])('%s -> tavern', (path) => {
        expect(screenBackgroundFor(path)).toBeNull();
    });
});
