import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT, sourceFiles } from '@/scripts/shared/system-ratchet';

/** Read a rules patch of an import, not the rules of a campaign */
const PATCH_READERS = [
    'lib/server/compendium-import/service/report.ts',
    'lib/utils/compendium-import/labels.ts',
];

const RAW = /\bclasses\??\.enabled\b(?!')/;

describe('the classes switch in the core', () => {
    it('knows a raw read', () => {
        expect(RAW.test('data?.classes.enabled')).toBe(true);
        expect(RAW.test("t('sections.classes.enabled')")).toBe(false);
    });

    it('is asked through classesEnabled: the stored flag outlives a change of system', () => {
        const raw = sourceFiles(['lib', 'components', 'app'])
            .filter((file) => !PATCH_READERS.includes(file))
            .filter((file) =>
                RAW.test(fs.readFileSync(path.join(ROOT, file), 'utf8'))
            );

        expect(raw).toEqual([]);
    });
});
