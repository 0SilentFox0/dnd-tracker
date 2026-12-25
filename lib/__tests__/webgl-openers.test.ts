import { describe, expect, it } from 'vitest';

import { readSource, sources } from './helpers/source-files';

/** Contexts are few and get lost: each kind has one place that opens, restores and releases it. */
const OPENERS: Record<string, RegExp> = {
    'lib/utils/canvas/gl.ts': /getContext\(\s*['"`](experimental-)?webgl/,
    'components/dice/renderer.ts': /new\s+(THREE\.)?WebGLRenderer\b/,
};

const found = (pattern: RegExp) =>
    ['app', 'components', 'lib', 'systems']
        .flatMap(sources)
        .filter((file) => pattern.test(readSource(file)));

describe('WebGL openers', () => {
    it.each(Object.entries(OPENERS))('only %s does it', (opener, pattern) => {
        expect(found(pattern)).toEqual([opener]);
    });
});
