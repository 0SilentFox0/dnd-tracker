import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOTS = ['components', 'systems', 'app', 'lib'];

const SHARED_HOOK = 'lib/hooks/common/input/useEscape.ts';

const ALLOWED = [
    'components/maps/editor/MapWorkbench.tsx',
    // capture phase ahead of every other layer, so Esc closes only the search window
    'lib/hooks/help/useSearchHotkey.ts',
    'lib/hooks/world/markers/usePinGesture.ts',
];

// Covers only addEventListener('keydown') + an 'Escape' literal in one file; element onKeyDown handlers are out of scope.
const keydownListener = /addEventListener\(\s*['"]keydown['"]/;

const escapeKey = /['"]Escape['"]/;

function walk(dir: string, out: string[]): string[] {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);

        if (e.isDirectory()) {
            if (e.name !== 'node_modules' && e.name !== '__tests__')
                walk(p, out);
        } else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
            out.push(p);
        }
    }

    return out;
}

describe('escape listeners', () => {
    it('only the allowlisted files bind their own Escape keydown listener', () => {
        const found = ROOTS.flatMap((r) => walk(r, []))
            .filter((f) => f !== SHARED_HOOK)
            .filter((f) => {
                const src = readFileSync(f, 'utf8');

                return keydownListener.test(src) && escapeKey.test(src);
            })
            .sort();

        expect(found).toEqual(ALLOWED);
    });
});
