import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

const DIRS = ['lib', 'components', 'app'];

const KEY_M = /\bKeyM\b/;

// file binding the physical M key -> file that calls useSuppressSingleKeys for it
const ALLOWED: Record<string, string> = {
    'components/scenario/desk/SceneLive.tsx': 'components/scenario/desk/SceneLive.tsx',
    'lib/hooks/world/useMapDrawing.ts': 'lib/hooks/world/useMapDrawing.ts',
    'lib/hooks/show/live/useShowLiveDesk.ts': 'lib/hooks/show/live/useShowLiveDesk.ts',
    'lib/utils/show/layers/tools.ts': 'components/show/editor/canvas/CanvasEditor.tsx',
};

const CALL_OWN = 'lib/constants/media/call.ts';

const walk = (dir: string): string[] =>
    fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
        const rel = path.join(dir, e.name);

        if (e.isDirectory())
            return e.name === '__tests__' || e.name === 'node_modules' ? [] : walk(rel);

        return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [rel] : [];
    });

describe('call mute hotkey (KeyM) bindings', () => {
    const bound = DIRS.flatMap(walk)
        .filter((f) => KEY_M.test(fs.readFileSync(path.join(ROOT, f), 'utf8')))
        .filter((f) => f !== CALL_OWN);

    it('every file binding KeyM is known', () => {
        expect(bound.sort()).toEqual(Object.keys(ALLOWED).sort());
    });

    it.each(Object.entries(ALLOWED))('%s is covered by %s', (_file, guard) => {
        expect(fs.readFileSync(path.join(ROOT, guard), 'utf8')).toContain(
            'useSuppressSingleKeys('
        );
    });
});
