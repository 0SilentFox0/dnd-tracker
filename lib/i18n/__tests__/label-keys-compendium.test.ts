import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

import { COMPENDIUM_ERROR_KEYS } from '@/lib/constants/content/compendium-import';
import {
    COMPENDIUM_KINDS,
    COMPENDIUM_REF_KINDS,
} from '@/lib/utils/compendium-import/kinds';

const INPUT_ONLY = ['spellSchool', 'mergeParent'];

describe('compendium label keys', () => {
    expectLabelKeys('compendium', 'inputKinds', [
        ...COMPENDIUM_KINDS,
        ...INPUT_ONLY,
    ]);
    expectLabelKeys('compendium', 'categories', COMPENDIUM_KINDS);
    expectLabelKeys('compendium', 'targetKinds', [
        ...Object.values(COMPENDIUM_REF_KINDS),
        'scenarioPages',
    ]);
    expectLabelKeys('compendium', 'editions', ['classic', 'one', 'unknown']);
    expectLabelKeys('compendium', 'statuses', [
        'create',
        'update',
        'unchanged',
    ]);
    expectLabelKeys('compendium', 'coverage', ['native', 'manual', 'partial']);
    expectLabelKeys('compendium', 'errors', [
        ...Object.values(COMPENDIUM_ERROR_KEYS).map((key) =>
            key.replace('errors.', '')
        ),
        'unknownCode',
        'httpError',
        'readFailed',
        'previewFailed',
        'confirmFailed',
        'reportUnavailable',
        'reportLoadFailed',
        'optionsLoadFailed',
    ]);
});

const SOURCE_ROOTS = [
    'lib/server/compendium-import',
    'lib/utils/compendium-import',
];

/** Reasons of a failed picture have texts of their own */
const MEDIA_FETCH = 'media/fetch-image.ts';

const thrownCodes = () => {
    const codes = new Set<string>();

    const files = SOURCE_ROOTS.flatMap((root) =>
        (readdirSync(root, { recursive: true }) as string[])
            .filter(
                (f) =>
                    f.endsWith('.ts') &&
                    !f.includes('__tests__') &&
                    f !== MEDIA_FETCH
            )
            .map((f) => join(root, f))
    );

    for (const file of files)
        for (const match of readFileSync(file, 'utf8').matchAll(
            /(?:CompendiumError|fail)\(\s*'([A-Z_]+)'|[jJ]son\(\s*\{ code: '([A-Z_]+)'/g
        ))
            codes.add(match[1] ?? match[2]);

    return codes;
};

describe('compendium error codes', () => {
    it('every code the server throws or returns has a message key', () => {
        expect(thrownCodes()).toContain('COMPENDIUM_UNSUPPORTED');

        const missing = [...thrownCodes()].filter(
            (code) => !COMPENDIUM_ERROR_KEYS[code]
        );

        expect(missing).toEqual([]);
    });
});
